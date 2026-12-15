-- Datos iniciales del catálogo oficial de AYME Broaster, adicionales y configuración comercial.
-- No crea usuarios, pedidos ni movimientos ficticios.

INSERT INTO categories (id, label, slug, description, includes_note, position, is_active) VALUES
  (
    'broaster',
    'BROASTER',
    'broaster',
    'Crujiente por fuera, jugoso por dentro. Porciones servidas al momento.',
    'Todas las porciones incluyen papas fritas, arroz, ensalada y cremas.',
    1,
    1
  ),
  (
    'hamburguesas',
    'HAMBURGUESAS',
    'hamburguesas',
    'Clásicos al instante con acompañamientos generosos y cremas AYME.',
    'Todas incluyen papas fritas y/o al hilo, ensalada y cremas.',
    2,
    1
  ),
  (
    'complementos',
    'COMPLEMENTOS',
    'complementos',
    'Salchipapas, papas fritas, hot dog, huevo frito y pollito a la plancha.',
    '',
    3,
    1
  );

INSERT INTO products (id, category_id, name, description, price, image_url, is_available, is_featured, sort_order) VALUES
  ('broaster-pecho', 'broaster', 'Pecho', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 16.00, '/images/products/broaster/pecho.jpg', 1, 1, 1),
  ('broaster-muslo', 'broaster', 'Muslo', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 15.00, '/images/products/broaster/muslo.jpg', 1, 1, 2),
  ('broaster-pierna', 'broaster', 'Pierna', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 14.00, '/images/products/broaster/pierna.jpg', 1, 0, 3),
  ('broaster-pulpitas', 'broaster', 'Pulpitas', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 14.00, '/images/products/broaster/pulpitas.jpg', 1, 0, 4),
  ('broaster-pulpitas-acevichadas', 'broaster', 'Pulpitas acevichadas', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 18.00, '/images/products/broaster/pulpitas-acevichadas.jpg', 1, 1, 5),
  ('broaster-pulpitas-bbq', 'broaster', 'Pulpitas BBQ', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 18.00, '/images/products/broaster/pulpitas-bbq.jpg', 1, 0, 6),
  ('broaster-ala', 'broaster', 'Ala', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 11.00, '/images/products/broaster/ala.jpg', 1, 0, 7),
  ('broaster-ala-hot-dog', 'broaster', 'Ala + Hot Dog', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 13.00, '/images/products/broaster/ala-hot-dog.jpg', 1, 0, 8),
  ('broaster-ala-doble', 'broaster', 'Ala doble', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 16.00, '/images/products/broaster/ala-doble.jpg', 1, 0, 9),
  ('broaster-ala-triple', 'broaster', 'Ala triple', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 20.00, '/images/products/broaster/ala-triple.jpg', 1, 0, 10),
  ('broaster-cuellito', 'broaster', 'Cuellito', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 10.00, '/images/products/broaster/cuellito.jpg', 1, 0, 11),
  ('broaster-cuello-ala', 'broaster', 'Cuello / ala', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 15.00, '/images/products/broaster/cuello-ala.jpg', 1, 0, 12),
  ('broaster-mollejitas', 'broaster', 'Mollejitas', 'Porción broaster con papas fritas, arroz, ensalada y cremas.', 17.00, '/images/products/broaster/mollejitas.jpg', 1, 0, 13),

  ('hamburguesa-crispy', 'hamburguesas', 'Hamburguesa CRISPY', 'Incluye papas fritas y/o al hilo, ensalada y cremas.', 10.00, '/images/products/hamburguesas/hamburguesa-crispy.jpg', 1, 1, 1),
  ('hamburguesa-carne', 'hamburguesas', 'Hamburguesa de carne', 'Incluye papas fritas y/o al hilo, ensalada y cremas.', 8.00, '/images/products/hamburguesas/hamburguesa-carne.jpg', 1, 0, 2),
  ('hamburguesa-pollo-deshilachado', 'hamburguesas', 'Hamburguesa de pollo deshilachado', 'Incluye papas fritas y/o al hilo, ensalada y cremas.', 9.00, '/images/products/hamburguesas/hamburguesa-pollo-deshilachado.jpg', 1, 1, 3),
  ('hamburguesa-milanesa-pollo', 'hamburguesas', 'Hamburguesa de milanesa de pollo', 'Incluye papas fritas y/o al hilo, ensalada y cremas.', 9.00, '/images/products/hamburguesas/hamburguesa-milanesa-pollo.jpg', 1, 0, 4),
  ('hamburguesa-chorizo', 'hamburguesas', 'Hamburguesa de chorizo', 'Incluye papas fritas y/o al hilo, ensalada y cremas.', 8.00, '/images/products/hamburguesas/hamburguesa-chorizo.jpg', 1, 0, 5),

  ('complemento-salchipapas', 'complementos', 'Salchipapas', 'Papas fritas con salchicha.', 8.00, '/images/products/complementos/salchipapas.jpg', 1, 1, 1),
  ('complemento-porcion-papas', 'complementos', 'Porción de papas', 'Porción de papas fritas.', 7.00, '/images/products/complementos/porcion-papas.jpg', 1, 0, 2),
  ('complemento-porcion-hot-dog', 'complementos', 'Porción de hot dog', 'Porción de hot dog.', 2.00, '/images/products/complementos/porcion-hot-dog.jpg', 1, 0, 3),
  ('complemento-huevo-frito', 'complementos', 'Huevo frito', 'Huevo frito.', 3.00, '/images/products/complementos/huevo-frito.jpg', 1, 0, 4),
  ('complemento-pollito-a-la-plancha', 'complementos', 'Pollito a la plancha', 'Pollo a la plancha.', 16.00, '/images/products/complementos/pollito-a-la-plancha.jpg', 1, 0, 5);

INSERT INTO addons (id, name, addon_type, price, is_available, sort_order) VALUES
  ('crema-mayonesa', 'Mayonesa', 'cream', 0.00, 1, 1),
  ('crema-mostaza', 'Mostaza', 'cream', 0.00, 1, 2),
  ('crema-ketchup', 'Ketchup', 'cream', 0.00, 1, 3),
  ('crema-golf', 'Golf', 'cream', 0.00, 1, 4),
  ('crema-tartara', 'Tártara', 'cream', 0.00, 1, 5),
  ('crema-aceituna', 'Aceituna', 'cream', 0.00, 1, 6),
  ('crema-aji', 'Ají', 'cream', 0.00, 1, 7),
  ('extra-hot-dog', 'Adicional de hot dog', 'extra', 2.00, 1, 8),
  ('extra-huevo-frito', 'Adicional de huevo frito', 'extra', 3.00, 1, 9),
  ('extra-porcion-papas', 'Adicional de papas fritas', 'extra', 7.00, 1, 10);

INSERT INTO business_settings (id, name, phone, whatsapp_number, address, hours, maps_url, currency) VALUES
  (
    1,
    'AYME Broaster',
    '955 362 234',
    '51955362234',
    'Calle José Gálvez Egúsquiza 233, Villa María del Triunfo 15811, Lima, Perú.',
    'Martes a sábado · 6:00 p. m. – 1:00 a. m.',
    'https://maps.app.goo.gl/a6Wcs4y43WprrkqU9',
    'PEN'
  );
