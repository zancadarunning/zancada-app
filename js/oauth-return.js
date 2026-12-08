// Vuelta automática a la app tras autorizar un reloj (ver api/_lib/oauth-link.js).
// Va en un archivo aparte porque la CSP del sitio no deja correr scripts escritos dentro de la página.
// Solo navega a la pantalla de conexión de Zancada: cualquier otro destino se ignora.
(function(){
  var el = document.getElementById('oauth-return');
  var url = el ? el.getAttribute('href') || '' : '';
  if(url.indexOf('/conectar?') === 0) window.location.replace(url);
  else if(url.indexOf('intent://www.zancada.org/conectar?') === 0) window.location.href = url;
})();
