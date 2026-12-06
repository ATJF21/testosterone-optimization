# make paper   Compile the paper from the committed generated/*.tex (no MATLAB needed)
# make test    Cross-check the website model against MATLAB outputs (Node, no dependencies)
# make all     Regenerate every output from scratch (MATLAB + toolboxes required)

.PHONY: paper test all

paper:
	cd paper && latexmk -pdf -interaction=nonstopmode -halt-on-error main.tex
	cp paper/main.pdf docs/paper.pdf

test:
	node tests/check_site.js

all:
	matlab -batch "run('matlab/run_all.m')"
