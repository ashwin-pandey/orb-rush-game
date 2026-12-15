.PHONY: test run

test:
	node --test tests/*.test.js

run:
	python3 -m http.server 8000
