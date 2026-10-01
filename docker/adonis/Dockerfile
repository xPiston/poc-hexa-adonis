# Image du meme coeur hexagonal, adapters AdonisJS.
#
# Pendant Node des docker/php/Dockerfile (Symfony), docker/quarkus/Dockerfile et
# docker/bookingd/Dockerfile (Go) : pas d'entrypoint.sh ici non plus. Les
# migrations et le seed de demonstration tournent au demarrage, pilotes par
# BOOKING_BOOTSTRAP_DB (voir bin/server.ts).
#
# Construire (depuis la racine du projet) :
#   docker build -f docker/adonis/Dockerfile -t poc-hexa-adonis .
#
# Lancer :
#   docker run -i --rm -p 3333:3333 poc-hexa-adonis
#
# Adapter entrant CLI (meme image, memes ports entrants) :
#   docker run -i --rm poc-hexa-adonis node ace booking:expire-pending

FROM node:24-alpine AS build

WORKDIR /src

# Les dependances d'abord : tant que les manifestes ne changent pas, Docker
# reutilise cette couche et la compilation ne repart pas de zero.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# `node ace build` compile le TypeScript et produit un dossier `build/`
# autonome, avec son propre package.json.
RUN node ace build

FROM node:24-alpine AS runtime

ENV NODE_ENV=production

WORKDIR /app

COPY --from=build /src/build/package.json /src/build/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /src/build ./

# Pas de root pour servir du trafic : l'image node fournit deja l'utilisateur.
USER node

EXPOSE 3333
CMD ["node", "bin/server.js"]
