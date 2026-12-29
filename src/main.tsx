import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import './ui/sc.css';
import '@fontsource-variable/archivo/wdth.css';
import './ui/style.css';
import { App } from './ui/App';
import { CD } from './medium';
createRoot(document.getElementById('root')!).render(<App />);
// 装成应用后可离线打开；嵌在别的页面里时不注册
if (import.meta.env.PROD && import.meta.env.MODE !== 'artifact' && window.top === window) void navigator.serviceWorker?.register('./sw.js').catch(() => {});
// CD 的切片要自己解：先把解的程序备好，点开专辑时不用等
if (CD && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) setTimeout(() => void import('./cd/press').then(m => m.warmPress()).catch(() => {}), 1200);
