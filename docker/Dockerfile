# Multi-stage build for Go app (Go 1.24)
FROM golang:1.24-alpine as builder
WORKDIR /src

# Cache dependencies
COPY go.mod go.sum ./
RUN go mod download

# Copy source and build
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /src/labor_manager

# Final image
FROM alpine:3.18
RUN apk add --no-cache ca-certificates
WORKDIR /app
COPY --from=builder /src/labor_manager /app/labor_manager
COPY --from=builder /src/static /app/static
COPY --from=builder /src/config.json /app/config.json
# keep uploads directory mountable
RUN mkdir -p /app/uploads
EXPOSE 8888
ENTRYPOINT ["/app/labor_manager"]



