package lowmere

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"testing/synctest"
	"time"
)

// theSea is the pretend tides service.
type theSea struct{ stopped time.Duration }

func (s *theSea) Next(ctx context.Context, harbour string) (string, error) {
	start := time.Now()
	switch harbour {
	case "Lowmere":
		return "high at 14:20", nil
	case "Atlantis":
		return "", fmt.Errorf("tides of %s: %w", harbour, ErrNoHarbour)
	case "Hollin":
		return "", errors.New("login to tides-db failed, password=herring")
	}
	select { // everywhere else it takes an hour
	case <-time.After(time.Hour):
		return "low at 3:00", nil
	case <-ctx.Done():
		s.stopped = time.Since(start)
		return "", fmt.Errorf("tides of %s: %w", harbour, ctx.Err())
	}
}

func call(sea *theSea, ctx context.Context, method, path string) (*httptest.ResponseRecorder, time.Duration) {
	w, start := httptest.NewRecorder(), time.Now()
	within(24*time.Hour, method+" "+path+": the handler never comes back.", func() {
		NewHandler(sea).ServeHTTP(w, httptest.NewRequestWithContext(ctx, method, path, nil))
	})
	return w, time.Since(start)
}

func TestHandler(t *testing.T) {
	log.SetOutput(io.Discard) // the player may log the reasons
	synctest.Test(t, func(t *testing.T) {
		sea := &theSea{}
		w, _ := call(sea, t.Context(), "GET", "/tides/Lowmere")
		var got map[string]string
		if err := json.Unmarshal(w.Body.Bytes(), &got); w.Code != 200 || err != nil || got["harbour"] != "Lowmere" || got["tide"] != "high at 14:20" {
			quit("GET /tides/Lowmere answered %d %q.\nIt should be 200 {\"harbour\":\"Lowmere\",\"tide\":\"high at 14:20\"}.", w.Code, w.Body)
		}
		if kind := w.Header().Get("Content-Type"); !strings.HasPrefix(kind, "application/json") {
			quit("GET /tides/Lowmere answered the right JSON, but the header Content-Type says %q.\n"+
				"It should be application/json, and it must be set before the first byte of the body.", kind)
		}
		for _, c := range []struct {
			method, path string
			want         int
			why          string
		}{
			{"GET", "/tides/Atlantis", 404, "There is no such harbour (ErrNoHarbour, wrapped)."},
			{"POST", "/tides/Lowmere", 405, "Only GET is allowed here. ServeMux can do that for you, when the pattern begins with the method."},
			{"GET", "/tides/Hollin", 500, "The tides service failed."},
		} {
			w, _ := call(sea, t.Context(), c.method, c.path)
			if w.Code != c.want {
				quit("%s %s answered %d, but it should be %d. %s", c.method, c.path, w.Code, c.want, c.why)
			}
			if strings.Contains(w.Body.String(), "password") {
				quit("%s %s told the customer: %q.\nThe text of an error is for our log. Customers get a short word, like \"internal error\".", c.method, c.path, strings.TrimSpace(w.Body.String()))
			}
		}
		w, took := call(sea, t.Context(), "GET", "/tides/Farway")
		if w.Code != 504 || took != 2*time.Second {
			quit("GET /tides/Farway: the tides service would need an hour. The customer got %d after %v. It should be 504 after 2s.", w.Code, took)
		}
		ctx, cancel := context.WithTimeout(t.Context(), time.Second)
		defer cancel()
		sea.stopped = time.Hour
		call(sea, ctx, "GET", "/tides/Farway")
		synctest.Wait()
		if sea.stopped != time.Second {
			quit("GET /tides/Farway, and the customer hangs up after 1 second. The tides service was kept busy for %v.\nThe request has a context that ends when the customer leaves: r.Context(). Does tides.Next get a child of it?", sea.stopped)
		}
	})
}

// wire is a network inside the program, so that the clock of the test can jump.
type wire struct {
	calls  chan net.Conn
	closed chan struct{}
	once   sync.Once
	broken error
}

func newWire() *wire { return &wire{calls: make(chan net.Conn), closed: make(chan struct{})} }

func (w *wire) Accept() (net.Conn, error) {
	if w.broken != nil {
		return nil, w.broken
	}
	select {
	case c := <-w.calls:
		return c, nil
	case <-w.closed:
		return nil, net.ErrClosed
	}
}
func (w *wire) Close() error   { w.once.Do(func() { close(w.closed) }); return nil }
func (w *wire) Addr() net.Addr { return &net.UnixAddr{Name: "wire", Net: "unix"} }

func (w *wire) dial(context.Context, string, string) (net.Conn, error) {
	here, there := net.Pipe()
	select {
	case w.calls <- there:
		return here, nil
	case <-w.closed:
		return nil, errors.New("connection refused")
	}
}

// quiet opens a connection, says this much, and then nothing. It tells how long the server waited before it hung up.
func (w *wire) quiet(says string) time.Duration {
	c, err := w.dial(context.Background(), "", "")
	if err != nil {
		quit("The server takes no connections: %v", err)
	}
	defer c.Close()
	io.WriteString(c, says)
	c.SetReadDeadline(time.Now().Add(time.Hour))
	start := time.Now()
	io.Copy(io.Discard, c)
	return time.Since(start)
}

// A server that works for a while and then gets the word to stop.
type evening struct {
	wire   *wire
	client *http.Client
	stop   context.CancelFunc
	result chan error
	begun  time.Time
	took   time.Duration // until Serve came back
}

func open(t *testing.T, grace time.Duration, work time.Duration) *evening {
	ctx, cancel := context.WithCancel(t.Context())
	e := &evening{wire: newWire(), stop: cancel, result: make(chan error, 1), begun: time.Now()}
	e.client = &http.Client{Transport: &http.Transport{DialContext: e.wire.dial, DisableKeepAlives: true}}
	server := NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-time.After(work):
			io.WriteString(w, "to the last word")
		case <-r.Context().Done():
		}
	}))
	server.ErrorLog = log.New(io.Discard, "", 0)
	go func() {
		err := Serve(ctx, e.wire, server, grace)
		e.took = time.Since(e.begun)
		e.result <- err
	}()
	return e
}

func (e *evening) ask() string {
	r, err := e.client.Get("http://lowmere/")
	if err != nil {
		return "no answer"
	}
	defer r.Body.Close()
	body, err := io.ReadAll(r.Body)
	if err != nil {
		return "half an answer"
	}
	return string(body)
}

func (e *evening) end() (err error, after time.Duration) {
	within(24*time.Hour, "The context of Serve has ended, but Serve never comes back.", func() { err = <-e.result })
	return err, e.took
}

func gone(about string) {
	time.Sleep(time.Hour)
	synctest.Wait()
	if still := stuck(); still != "" {
		quit("%s An hour later there are still goroutines.\n%s", about, still)
	}
}

func TestQuietCustomers(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		e := open(t, time.Second, 0)
		if took := e.wire.quiet("GET / HTTP/1.1\r\nHost: low"); took > 6*time.Second {
			quit("A customer sent half of a header and then nothing. The server held the connection for %v and more, and it should be 5s.\n"+
				"A few thousand of these, and nobody else gets in. http.Server has a field for it, and its zero value means: wait forever.", took)
		}
		if took := e.wire.quiet("GET / HTTP/1.1\r\nHost: lowmere\r\n\r\n"); took > 62*time.Second {
			quit("A customer got his answer and then said nothing more, but he did not hang up. The server held the connection for %v and more. It should be 1m0s.", took)
		} else if took < 50*time.Second {
			quit("A customer got his answer and was quiet for %v, and the server hung up on him. It should wait for 1m0s, because a new connection is expensive.", took)
		}
		e.stop()
		e.end()
	})
}

func TestServe(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		about := "A request needs 3 seconds. After 1 second the context of Serve ends. The grace is 10 seconds."
		e := open(t, 10*time.Second, 3*time.Second)
		answer := make(chan string, 1)
		go func() { answer <- e.ask() }()
		time.Sleep(time.Second)
		e.stop()
		time.Sleep(time.Second)
		if late := e.ask(); late != "no answer" {
			quit("%s\nOne second after that a new customer came, and he was still let in. Is anybody listening to the context?", about)
		}
		err, after := e.end()
		if after < 3*time.Second {
			quit("%s\nServe came back after %v with the error %v, while the request was still running. main() ends after Serve, so the customer gets half an answer.\n"+
				"server.Serve returns at once when Shutdown is called. It is Shutdown that waits, and only until its own context ends.", about, after, err)
		}
		got := <-answer
		if got != "to the last word" {
			quit("%s\nThe customer whose request had begun got %s.", about, got)
		}
		if err != nil || after > 4*time.Second {
			quit("%s\nThe request was finished after 3 seconds. Serve came back after %v with the error %v. It should be nil, and soon after the last request.", about, after, err)
		}
		gone("Serve has ended.")
	})
	synctest.Test(t, func(t *testing.T) {
		about := "A request needs an hour. After 1 second the context of Serve ends. The grace is 5 seconds."
		e := open(t, 5*time.Second, time.Hour)
		answer := make(chan string, 1)
		go func() { answer <- e.ask() }()
		time.Sleep(time.Second)
		e.stop()
		err, after := e.end()
		if after < 6*time.Second || after > 7*time.Second {
			quit("%s\nServe came back after %v with the error %v. It should be after 6s.", about, after, err)
		}
		if err == nil {
			quit("%s\nThe request was cut off, but Serve returned nil. Somebody should know: return the error of Shutdown.", about)
		}
		time.Sleep(time.Second)
		select {
		case <-answer:
		default:
			quit("%s\nServe came back, but the connection is still open and the request still runs. Shutdown never cuts anybody off. After the grace, server.Close() does.", about)
		}
		gone("Serve has ended.")
	})
	synctest.Test(t, func(t *testing.T) {
		broken := errors.New("the cable is gone")
		w := newWire()
		w.broken = broken
		var err error
		start := time.Now()
		ctx, cancel := context.WithTimeout(t.Context(), time.Hour)
		defer cancel()
		within(24*time.Hour, "The listener is broken, and Serve waits forever.", func() { err = Serve(ctx, w, NewServer(http.NotFoundHandler()), time.Second) })
		if !errors.Is(err, broken) || time.Since(start) > time.Second {
			quit("The listener is broken from the start (%q). Serve came back after %v with the error %v.\nIt should return this error at once, and not wait until somebody stops it.", broken, time.Since(start), err)
		}
		gone("Serve has ended because of the broken listener.")
	})
}
