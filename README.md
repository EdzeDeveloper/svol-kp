# Kadastrale percelen frontend

Svelte + OpenLayers frontend voor openbare kadastrale perceeldata via de PDOK/Kadaster WFS-service.

## Starten

```powershell
npm install
npm run dev
```

Open daarna `http://127.0.0.1:5173`.

## Controleren

```powershell
npm run check
npm run build
```

## Gebruik

- Zoom in tot straatniveau.
- De app haalt de zichtbare percelen op uit `https://service.pdok.nl/kadaster/kadastralekaart/wfs/v5_0`.
- Klik op een perceel om alle properties te bekijken die de openbare API teruggeeft.

## Belangrijke beperking

Eigenaarsnamen en andere persoonsgegevens zijn niet beschikbaar via de openbare PDOK Kadastrale Kaart API. De app toont daarom alle publiek beschikbare perceeldata, maar geen private eigenaarinformatie.
