.PHONY: build run clean

build:
	go build -o myapp .

run:
	./myapp

clean:
	go clean
	rm -f myapp