-- Generado por source/scripts/gen-codes.mjs. Solo hashes: los códigos no están acá.
-- Correr después de schema.sql. Reemplaza los códigos anteriores.
insert into public.access_codes (participant_id, code_hash) values
  ('qs-pablo-gimenez', 'a948a8014034a0163967d7129a3b63ddd95b751425ac0c543be21439c255307c'),
  ('qs-nicolas-rivero', '568c0c23ed396a098cd7dc2b9728d581607bb2d9644664fbf3343760c922421d'),
  ('qs-agustin-goni', '7e975b2533a6308212cb28cf12c5ec47b2f36d78f06277b2d10aff5e6a082756'),
  ('qs-julieta-piccioni', '199449c77abd71832c4234ba678f2e604b21ed4aa6c8913ad9f086d377a13409'),
  ('qs-sebastian-carnota', '774d6236a3bd63bac4e5995aacf43ea20fd7f417b63439c2cab50f547144be46'),
  ('qs-jesica-titaro', '21dfdf6e1ceb9fa4931d676a5b36c33fa2a237a99a4b81a159033c5192ba62f7'),
  ('qs-matias-herrera', 'f717aa15523fc4ba50eec30b5340ebfaba9158b2256bf78116ad26c89dc8326c'),
  ('qs-jonathan-torres', 'd7afd1ed676d413b304a4f014ef88caf92e2f92e121db3c2e8b572006390b3e1'),
  ('qs-francisco-tapia', '0df1f87a4a83bfa81f7e4bc4557ae289a22979b29ac74b8d50407ffa6054b33f'),
  ('qs-david-troila', '118d2c48c163c1c3c8b2e8f33cc7943c354412130c9b4cc3f33259530da50506'),
  ('qs-sergio-maturano', 'db0775ded5b32424eb4ca7b8c403fd97ad162e2f640c46f340e360046a084f63'),
  ('qs-javier-de-vergilio', '445a2564d7800524883e2469225ee37809d09bc27ccbdadc3c2f0ff47493f509'),
  ('qs-loreana-lucero', 'ebccad9cfbdda5298a08f08301eb69328a71ff0e08b0eb02b51cbc5fe194dfe8'),
  ('qs-valeria-ventura', 'af254b967b58cc3480352beef688e9a18cea09bf21d7d1cd3c17e637ffcebdb7'),
  ('qs-adolfo-wetzel', 'f65a61da8fc46eb17ba6d462be078fc7341b2854f730f0fccb4049faac687dd0'),
  ('qs-mayra-milanesio', 'ea6f5aa959bfb92cf224f04e693f2749a5617a097dec8d621cb611f2c3493be3'),
  ('qs-eugenio-balbastro', 'ab5d1b678b0bc7e619c05be9c914c0dd37075f046470119186976b30be8ddade'),
  ('qs-lucrecia-moralejo', '32cf32097175639fd1c4d59ee775a7d4472f162072d25a930827f971c206b9d9'),
  ('qs-mariana-azua', '143fdf6412189508aa2cf290cb9a23ca3cfa356ea93082c18720f113df148621')
on conflict (participant_id) do update set code_hash = excluded.code_hash;
