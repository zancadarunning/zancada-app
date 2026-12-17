#!/bin/sh
# Lo llama el ignoreCommand de vercel.json (que no puede pasar de 256 caracteres).
# Exit 0 = saltar el build; exit 1 = compilar.
# 1) Solo se compila main: las ramas/PR no generan previews (los tests corren en GitHub Actions).
# 2) En main se salta si el commit solo toca archivos que no se publican.
[ "$VERCEL_GIT_COMMIT_REF" != "main" ] && exit 0
git diff --quiet HEAD^ HEAD -- . ':(exclude)test' ':(exclude)docs' ':(exclude)sql' ':(exclude)mobile' ':(exclude)email-templates' ':(exclude).github' ':(exclude)evals' ':(exclude)loadtest' ':(exclude)privado-zancada' ':(exclude)*.md'
