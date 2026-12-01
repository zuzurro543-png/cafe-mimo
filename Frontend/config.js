/* Dirección del backend. Por defecto: el mismo equipo que sirve esta página, puerto 5000.
   Si el backend está en otra computadora, escribe su IP, por ejemplo:
   API_URL: "http://192.168.1.50:5000"                                              */
window.CAFE_CONFIG = {
  API_URL: `${location.protocol}//${location.hostname}:5000`,
};
