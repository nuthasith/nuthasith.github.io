#!/bin/bash
set -e

cd "$(dirname "$0")/quickstart"

echo "Building site..."
rm -rf public.new
hugo -d public.new

echo "Copying output to repository root..."
# cp never deletes, so clear the last build first or removed pages stay online.
for item in public/* public.new/*; do rm -rf "../${item#*/}"; done
cp -r public.new/* ..
rm -rf public
mv public.new public

echo "Done! Review changes with 'git status', then commit and push."
