import { configApp } from '@adonisjs/eslint-config'

export default [
  // `frontend/` est un projet Vite separe, avec ses propres regles et sa propre
  // convention de nommage (PascalCase pour les composants React). C'est le MEME
  // frontend que les versions Symfony, Quarkus et Go, pose ici tel quel : le
  // linter du backend n'a pas a le reecrire.
  { ignores: ['frontend/**', 'build/**'] },
  ...configApp(),
]
