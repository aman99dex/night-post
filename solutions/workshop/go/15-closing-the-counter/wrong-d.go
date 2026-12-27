package lowmere

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net"
	"net/http"
	"time"
)

// patience is how long a customer waits for the tides.
const patience = 2 * time.Second

// NewHandler answers GET /tides/{harbour} with JSON like {"harbour":"Lowmere","tide":"high at 14:20"}.
//
//	404 when there is no such harbour
//	405 for every other method than GET (and HEAD)
//	504 when the tides need longer than patience
//	500 for every other error. The reason goes to our log and not to the customer.
func NewHandler(tides Tides) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /tides/{harbour}", func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(context.Background(), patience)
		defer cancel()
		harbour := r.PathValue("harbour")
		tide, err := tides.Next(ctx, harbour)
		switch {
		case errors.Is(err, ErrNoHarbour):
			http.Error(w, "no such harbour", http.StatusNotFound)
		case errors.Is(err, context.DeadlineExceeded):
			http.Error(w, "the tides are slow today", http.StatusGatewayTimeout)
		case err != nil:
			log.Printf("tides of %q: %v", harbour, err)
			http.Error(w, "internal error", http.StatusInternalServerError)
		default:
			w.Header().Set("Content-Type", "application/json")
			json.NewEncoder(w).Encode(map[string]string{"harbour": harbour, "tide": tide})
		}
	})
	return mux
}

// NewServer makes the server. A customer who opens a connection and does not finish the header of the request is sent away
// after 5 seconds. A connection that is quiet between two requests is closed after 1 minute.
func NewServer(handler http.Handler) *http.Server {
	return &http.Server{
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       time.Minute,
	}
}

// Serve answers requests until ctx ends. Then it takes no new ones, and finishes those that have begun, for at most `grace`.
//
//   - all finished: nil
//   - somebody needs longer than grace: close everything and return the error of Shutdown
//   - the server stops by itself, before ctx ends: return its error at once
func Serve(ctx context.Context, listener net.Listener, server *http.Server, grace time.Duration) error {
	failed := make(chan error, 1)
	go func() { failed <- server.Serve(listener) }()
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
	}
	last, cancel := context.WithTimeout(context.WithoutCancel(ctx), grace) // ctx has ended already, so Shutdown needs a new one
	defer cancel()
	if err := server.Shutdown(last); err != nil {
		server.Close()
		return err
	}
	return nil
}
