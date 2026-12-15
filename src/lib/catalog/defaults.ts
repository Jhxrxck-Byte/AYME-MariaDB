import type { CatalogAddon, ProductCategoryId } from "@/types/admin";

export type MenuItem = {
  id: string;
  name: string;
  price: number;
  image: string;
  description: string;
  featured?: boolean;
};

export type ProductCategory = {
  id: ProductCategoryId;
  label: string;
  title: string;
  eyebrow: string;
  description: string;
  includes?: string;
  items: MenuItem[];
};

export const WHATSAPP_NUMBER = "51955362234";
export const WHATSAPP_DISPLAY = "955 362 234";
export const MAPS_URL = "https://maps.app.goo.gl/a6Wcs4y43WprrkqU9";
export const BUSINESS_NAME = "AYME Broaster";
export const BUSINESS_SLOGAN = "Barriga llena, corazón contento";
export const BUSINESS_HOURS = "Martes a sábado · 6:00 p. m. – 1:00 a. m.";
export const BUSINESS_ADDRESS =
  "Calle José Gálvez Egúsquiza 233, Villa María del Triunfo 15811, Lima, Perú.";

export function whatsappUrl(
  message = "¡Hola AYME! Quisiera realizar un pedido.",
  phoneNumber = WHATSAPP_NUMBER,
) {
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}

export const navSections = [
  { href: "/", label: "INICIO" },
  { href: "/broaster", label: "BROASTER" },
  { href: "/hamburguesas", label: "HAMBURGUESAS" },
  { href: "/complementos", label: "COMPLEMENTOS" },
] as const;

export const sequences = {
  menu: Array.from(
    { length: 120 },
    (_, index) =>
      `/sequences/landing/menu/AYME_Menu_Page_Turn_12s_${String(index).padStart(3, "0")}.jpg`,
  ),
  broaster: Array.from(
    { length: 50 },
    (_, index) =>
      `/sequences/landing/broaster/Fried_chicken_falling_onto_plate_012bf4cc_${String(index).padStart(3, "0")}.jpg`,
  ),
  hamburguesas: Array.from(
    { length: 50 },
    (_, index) =>
      `/sequences/landing/hamburguesas/Cheeseburger_assembling_on_plate_ef60adb7_${String(index).padStart(3, "0")}.jpg`,
  ),
  complementos: Array.from(
    { length: 50 },
    (_, index) =>
      `/sequences/landing/complementos/Fast_food_commercial_production_c27af478_${String(index).padStart(3, "0")}.jpg`,
  ),
};

export const defaultBroasterMenu: MenuItem[] = [
  { id: "broaster-pecho", name: "Pecho", price: 16, image: "/images/products/broaster/pecho.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas.", featured: true },
  { id: "broaster-muslo", name: "Muslo", price: 15, image: "/images/products/broaster/muslo.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas.", featured: true },
  { id: "broaster-pierna", name: "Pierna", price: 14, image: "/images/products/broaster/pierna.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
  { id: "broaster-pulpitas", name: "Pulpitas", price: 14, image: "/images/products/broaster/pulpitas.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
  { id: "broaster-pulpitas-acevichadas", name: "Pulpitas acevichadas", price: 18, image: "/images/products/broaster/pulpitas-acevichadas.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas.", featured: true },
  { id: "broaster-pulpitas-bbq", name: "Pulpitas BBQ", price: 18, image: "/images/products/broaster/pulpitas-bbq.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
  { id: "broaster-ala", name: "Ala", price: 11, image: "/images/products/broaster/ala.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
  { id: "broaster-ala-hot-dog", name: "Ala + Hot Dog", price: 13, image: "/images/products/broaster/ala-hot-dog.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
  { id: "broaster-ala-doble", name: "Ala doble", price: 16, image: "/images/products/broaster/ala-doble.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
  { id: "broaster-ala-triple", name: "Ala triple", price: 20, image: "/images/products/broaster/ala-triple.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
  { id: "broaster-cuellito", name: "Cuellito", price: 10, image: "/images/products/broaster/cuellito.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
  { id: "broaster-cuello-ala", name: "Cuello / ala", price: 15, image: "/images/products/broaster/cuello-ala.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
  { id: "broaster-mollejitas", name: "Mollejitas", price: 17, image: "/images/products/broaster/mollejitas.jpg", description: "Porción broaster con papas fritas, arroz, ensalada y cremas." },
];

export const defaultHamburguesasMenu: MenuItem[] = [
  { id: "hamburguesa-crispy", name: "Hamburguesa CRISPY", price: 10, image: "/images/products/hamburguesas/hamburguesa-crispy.jpg", description: "Incluye papas fritas y/o al hilo, ensalada y cremas.", featured: true },
  { id: "hamburguesa-carne", name: "Hamburguesa de carne", price: 8, image: "/images/products/hamburguesas/hamburguesa-carne.jpg", description: "Incluye papas fritas y/o al hilo, ensalada y cremas." },
  { id: "hamburguesa-pollo-deshilachado", name: "Hamburguesa de pollo deshilachado", price: 9, image: "/images/products/hamburguesas/hamburguesa-pollo-deshilachado.jpg", description: "Incluye papas fritas y/o al hilo, ensalada y cremas.", featured: true },
  { id: "hamburguesa-milanesa-pollo", name: "Hamburguesa de milanesa de pollo", price: 9, image: "/images/products/hamburguesas/hamburguesa-milanesa-pollo.jpg", description: "Incluye papas fritas y/o al hilo, ensalada y cremas." },
  { id: "hamburguesa-chorizo", name: "Hamburguesa de chorizo", price: 8, image: "/images/products/hamburguesas/hamburguesa-chorizo.jpg", description: "Incluye papas fritas y/o al hilo, ensalada y cremas." },
];

export const defaultComplementosMenu: MenuItem[] = [
  { id: "complemento-salchipapas", name: "Salchipapas", price: 8, image: "/images/products/complementos/salchipapas.jpg", description: "Papas fritas con salchicha.", featured: true },
  { id: "complemento-porcion-papas", name: "Porción de papas", price: 7, image: "/images/products/complementos/porcion-papas.jpg", description: "Porción de papas fritas." },
  { id: "complemento-porcion-hot-dog", name: "Porción de hot dog", price: 2, image: "/images/products/complementos/porcion-hot-dog.jpg", description: "Porción de hot dog." },
  { id: "complemento-huevo-frito", name: "Huevo frito", price: 3, image: "/images/products/complementos/huevo-frito.jpg", description: "Huevo frito." },
  { id: "complemento-pollito-a-la-plancha", name: "Pollito a la plancha", price: 16, image: "/images/products/complementos/pollito-a-la-plancha.jpg", description: "Pollo a la plancha." },
];

export const defaultCreams = [
  "Mayonesa",
  "Mostaza",
  "Ketchup",
  "Golf",
  "Tártara",
  "Aceituna",
  "Ají",
] as const;

export const defaultAddons: CatalogAddon[] = [
  { id: "crema-mayonesa", name: "Mayonesa", type: "cream", price: 0, available: true, sortOrder: 1 },
  { id: "crema-mostaza", name: "Mostaza", type: "cream", price: 0, available: true, sortOrder: 2 },
  { id: "crema-ketchup", name: "Ketchup", type: "cream", price: 0, available: true, sortOrder: 3 },
  { id: "crema-golf", name: "Golf", type: "cream", price: 0, available: true, sortOrder: 4 },
  { id: "crema-tartara", name: "Tártara", type: "cream", price: 0, available: true, sortOrder: 5 },
  { id: "crema-aceituna", name: "Aceituna", type: "cream", price: 0, available: true, sortOrder: 6 },
  { id: "crema-aji", name: "Ají", type: "cream", price: 0, available: true, sortOrder: 7 },
  { id: "extra-hot-dog", name: "Adicional de hot dog", type: "extra", price: 2, available: true, sortOrder: 8 },
  { id: "extra-huevo-frito", name: "Adicional de huevo frito", type: "extra", price: 3, available: true, sortOrder: 9 },
  { id: "extra-porcion-papas", name: "Adicional de papas fritas", type: "extra", price: 7, available: true, sortOrder: 10 },
];

export const defaultCategoryCatalog: ProductCategory[] = [
  {
    id: "broaster",
    label: "BROASTER",
    title: "Broaster Crunchy",
    eyebrow: "DORADO · CRUJIENTE · AYME",
    description: "Ese crunch que se escucha. Ese sabor que se queda.",
    includes: "Todas las porciones incluyen papas fritas, arroz, ensalada y cremas.",
    items: defaultBroasterMenu,
  },
  {
    id: "hamburguesas",
    label: "HAMBURGUESAS",
    title: "Hamburguesas",
    eyebrow: "UN CLÁSICO A TU MANERA",
    description: "Recién hechas, generosas y listas para ser tus favoritas.",
    includes: "Todas incluyen papas fritas y/o al hilo, ensalada y cremas.",
    items: defaultHamburguesasMenu,
  },
  {
    id: "complementos",
    label: "COMPLEMENTOS",
    title: "Para acompañar",
    eyebrow: "EL ANTOJO TAMBIÉN VA POR AQUÍ",
    description: "Pequeños favoritos que hacen grande el momento.",
    items: defaultComplementosMenu,
  },
];
