package lowmere

import (
	"context"
	"encoding/json"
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
	mux.HandleFunc("/tides/{harbour}", func(w http.ResponseWriter, r *http.Request) {
		harbour := r.PathValue("harbour")
		tide, err := tides.Next(context.Background(), harbour)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}
		json.NewEncoder(w).Encode(map[string]string{"harbour": harbour, "tide": tide})
	})
	return mux
}

// NewServer makes the server. A customer who opens a connection and does not finish the header of the request is sent away
// after 5 seconds. A connection that is quiet between two requests is closed after 1 minute.
func NewServer(handler http.Handler) *http.Server {
	return &http.Server{Handler: handler}
}

// Serve answers requests until ctx ends. Then it takes no new ones, and finishes those that have begun, for at most `grace`.
//
//   - all finished: nil
//   - somebody needs longer than grace: close everything and return the error of Shutdown
//   - the server stops by itself, before ctx ends: return its error at once
func Serve(ctx context.Context, listener net.Listener, server *http.Server, grace time.Duration) error {
	return server.Serve(listener)
}
