import './style.css';
import { initServices } from './services.js';
import { initTheme, initOwl } from './theme.js';
import { initPortfolio, initContact } from './ui.js';

const hero = document.getElementById('inicio');
let forest = null, dark = false;

initTheme((isDark) => { dark = isDark; if (forest) forest.setNight(isDark); });
initOwl();
initServices();
initPortfolio();
initContact();

// A mata 3D é a parte pesada (Three.js). Ela é baixada e montada depois que o resto da página já responde.
function startForest() {
  import('./forest.js')
    .then(({ initForest }) => {
      forest = initForest(hero, document.getElementById('mata'), document.getElementById('ipes'));
      if (forest) forest.setNight(dark, true);
    })
    .catch((e) => { hero.classList.add('no3d'); console.error(e); });   // sem WebGL o topo vira só o céu com o texto
}
if ('requestIdleCallback' in window) requestIdleCallback(startForest, { timeout: 1200 });
else setTimeout(startForest, 200);
