import { ScanBarcode, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { readFrame } from '../catalog/ean';
import { L } from '../i18n';
import { IconBtn } from './bits';

/** 有相机、用手指点的设备上，搜索框边上放一个扫条码 */
export function ScanBtn({ onFound }: { onFound: (code: string) => void }) {
  const [on, setOn] = useState(false); if (!navigator.mediaDevices?.getUserMedia || !matchMedia('(pointer: coarse)').matches) return null;
  return <><IconBtn type="button" label={L('扫条码', 'Scan a barcode')} onClick={() => setOn(true)}><ScanBarcode /></IconBtn>{on && <Scan onClose={() => setOn(false)} onFound={c => { setOn(false); onFound(c); }} />}</>;
}
/** 用相机扫封底的条码。画面只在本机里认，不上传、不存 */
function Scan({ onFound, onClose }: { onFound: (code: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), view = useRef<HTMLVideoElement>(null), [bad, setBad] = useState('');
  useEffect(() => {
    let on = true, timer = 0, cam: MediaStream | undefined; const v = view.current!, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!, stop = () => cam?.getTracks().forEach(t => t.stop());
    if (!box.current!.open) box.current!.showModal();
    const look = () => {
      if (!on) return; const W = v.videoWidth, H = v.videoHeight;
      if (W && v.readyState > 1) {
        // 只认屏幕上看得见的中间一块
        const k = Math.max(v.clientWidth / W, v.clientHeight / H), w = Math.min(W, v.clientWidth / k, v.clientHeight / k * 1.2), h = Math.min(H, w * 0.6); c.width = Math.round(Math.min(960, w)); c.height = Math.round(c.width * h / w); g.drawImage(v, (W - w) / 2, (H - h) / 2, w, h, 0, 0, c.width, c.height);
        const code = readFrame(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height); if (code) { stop(); navigator.vibrate?.(30); onFound(code.replace(/^0/, '')); return; }
      }
      timer = window.setTimeout(look, 80);
    };
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } }).then(s => { cam = s; if (!on) return stop(); v.srcObject = s; void v.play().catch(() => {}); look(); }, (e: Error) => { if (on) setBad(e.name === 'NotAllowedError' ? L('没有相机权限。在浏览器设置里允许，或者直接输入条码下面的数字。', 'No camera permission. Allow it in your browser settings, or type the digits under the barcode.') : L('打不开相机。可以直接输入条码下面的数字。', 'Could not open the camera. You can type the digits under the barcode.')); });
    return () => { on = false; clearTimeout(timer); stop(); };
  }, []);
  return <dialog ref={box} className="scan" aria-label={L('扫条码', 'Scan a barcode')} onClose={onClose}>
    <video ref={view} playsInline muted autoPlay />{!bad && <div className="aim" />}
    <p role="status">{bad || <>{L('对准封底的条码', 'Point at the barcode on the back cover')}<small>{L('画面只在本机识别，不上传', 'The picture is read on this device and never uploaded')}</small></>}</p>
    <IconBtn type="button" label={L('关闭', 'Close')} onClick={onClose}><X /></IconBtn>
  </dialog>;
}
