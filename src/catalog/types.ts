export type VinylStyle =
  | 'black' | 'solid' | 'translucent' | 'clear' | 'marble' | 'splatter' | 'swirl'
  | 'half' | 'tri' | 'colorInColor' | 'smoke' | 'picture' | 'glow' | 'galaxy'
  /** 两色交融 | 风车、放射楔形 | 从中心炸开 | 四拼 | 两面各一色 */
  | 'merge' | 'pinwheel' | 'burst' | 'quad' | 'sides';

/** 一张唱片胶体的外观 */
export interface VinylLook {
  style: VinylStyle;
  /** 主色在前 */
  colors: string[];
  /** 0 = 完全透明，1 = 不透明 */
  opacity: number;
  /** 溅在花纹上面的点子的颜色 */
  drops?: string[];
  /** 掺了云母粉的胶：哪几种颜色带光，metal 像金属，pearl 是珠光、虹彩 */
  sheen?: { kind: 'metal' | 'pearl'; colors: string[] };
  /** 掺了闪粉，闪粉是什么颜色 */
  glitter?: string[];
  /** 有一项资料没写、按样子猜的：两种颜色怎么分布，或随机混色是什么颜色 */
  loose?: '花纹' | '胶色';
  /** 原始描述，例如 "Red Translucent" */
  text: string;
}

/** 圆形以外的外形 */
export type Shape = 'heart' | 'star' | 'square' | 'triangle' | 'hexagon' | 'octagon' | 'nonagon' | 'decagon' | 'saw' | 'pumpkin' | 'egg' | 'flower' | 'cloud' | 'cross';
/** 盘面上的光学图案。hologram：浮在盘面上的立体图像；laser：激光刻在整个盘面上的彩虹花纹；foil：整面镭射膜；etched：空白面上的蚀刻，没有彩虹。side 是第几面（0 起），资料没写时为空 */
export interface Holo { kind: 'hologram' | 'laser' | 'foil' | 'etched'; side?: number }

export type DiscSize = 7 | 10 | 12;
export type Rpm = 33 | 45 | 78;
/** 没有图片封套时装的纸袋：house 印着厂牌，plain 是素的，都没写就只知道开了窗；hue 是写明的颜色，cut 是中间开了窗 */
export interface Bag { kind?: 'house' | 'plain'; hue?: string; cut?: true }
export type Packaging = 'single' | 'gatefold' | 'paper' | 'box';
export type InnerSleeve = 'white' | 'kraft' | 'black' | 'printed';

export interface Track {
  id: string;
  title: string;
  /** 曲目真实时长（秒），决定沟槽宽度 */
  duration: number;
  /** 属于哪一段：套装里的哪张专辑、哪首交响曲（资料里的小标题） */
  head?: string;
  /** 合辑里这首是谁唱的 */
  by?: string;
  /** 试听是同一首歌的另一个版本（原版顶混音版、录音室版顶现场）；maybe：古典里同一位演奏者的同一部作品，说不准是不是这次录音 */
  other?: boolean | 'maybe';
  /** 资料没写时长，duration 是估的 */
  assumed?: boolean;
  /** YouTube 上的整首：编号、几秒（Discogs 用户挂在这张专辑上的） */
  video?: { id: string; len: number };
  /** audioUrl 只是 30 秒试听，有整首时让给整首 */
  clip?: boolean;
  /** 可播放的音频地址；没有时只有底噪 */
  audioUrl?: string;
  /** 整首录音在哪里、多大（字节）：先整个取下来，再交给 audioUrl */
  full?: { url: string; size: number };
  /** 音频本身的时长（试听片段会比曲目短） */
  audioDuration?: number;
  /** 整面录成一个文件时，这首从文件的第几秒开始 */
  audioFrom?: number;
}

/** label：真标芯的照片，只有老唱片有 */
/** rpm：两面转速不同的碟，这一面自己的 */
export interface Side { name: string; tracks: Track[]; label?: string; rpm?: Rpm; /** rpm 是备注写明的，不是估的 */ told?: true; /** 从里往外刻：唱针落在里圈，往外走 */ out?: true }

/** 套装里一张碟自己的大小、转速和外形 */
export interface Plate { size: DiscSize; rpm: Rpm; mixed?: Rpm[]; inch?: string; shape?: Shape; weight: number; largeHole?: boolean }

/** CD 装在什么里：jewel 塑料盒、slim 薄塑料盒、fat 双碟厚盒、digipak 纸板夹塑料托、book 书本式、card 硬纸套、mini 日本那种缩小的 LP 封套、paper 薄纸套、snap 8 厘米单曲的长条纸壳、box 盒装 */
export type CdCase = 'jewel' | 'slim' | 'fat' | 'digipak' | 'book' | 'card' | 'mini' | 'paper' | 'snap' | 'box';
export interface CdSpec {
  kind: 'cd' | 'sacd' | 'hybrid';
  case: CdCase;
  /** 8 厘米的小碟 */
  small?: true;
  /** 金碟 */
  gold?: true;
  /** 盘面用的材料、工艺：SHM-CD、Blu-spec CD2、HDCD、XRCD */
  tech?: string[];
  /** 装碟的托：没写就是黑的（早年）或透明的（九十年代中以后） */
  tray?: string;
  /** 歌词本几页 */
  pages?: number;
  /** 折门、对开的封套 */
  fold?: true;
  /** 同一套里还有什么：DVD、黑胶 */
  extra?: string[];
}
export interface Pressing {
  id: string;
  /** 是 CD 的话，它自己的规格；尺寸、转速这些黑胶的项目用不上 */
  cd?: CdSpec;
  /** 这一版自己的名字 */
  title?: string;
  year: string;
  country: string;
  label: string;
  catno: string;
  barcode?: string;
  size: DiscSize;
  /** 资料写的尺寸不是 7/10/12 寸时，照原样显示 */
  inch?: string;
  shape?: Shape;
  holo?: Holo;
  /** 唱机上用哪一档 */
  rpm: Rpm;
  /** 一面 33、一面 45 的：资料里写的先后。每一面用哪个在 Side.rpm */
  mixed?: Rpm[];
  /** 老唱片规定的转速不是 78 时（Edison 80，早年的有 70 到 90 多），照实写，唱盘按它转；16（16⅔）、8（8⅓）是慢速的，唱机没有这一档，按 33 转 */
  spin?: number;
  weight: number;
  /** 厚几毫米：只有不按克重算的才写 */
  thick?: number;
  look: VinylLook;
  /** 多碟而且各张颜色不同时，每张一个 */
  looks?: VinylLook[];
  /** 一套里几张碟大小或转速不同时（LP 附带一张 7 寸），每张一个；size 是最大那张的 */
  plates?: Plate[];
  packaging: Packaging;
  /** 备注写明没有图片封套、装在纸袋里的 */
  bag?: Bag;
  /** 有没有侧标：资料写明的，或者从格式看得出没有的；没写就按 obiOf 猜 */
  obi?: boolean;
  /** 没有厂牌的（label 是空的）：self 是自己发行，none 是资料写明没有 */
  indie?: 'self' | 'none';
  inner: InnerSleeve;
  /** 45 转大孔 */
  largeHole?: boolean;
  notes?: string;
  /** 每张碟两面：[A,B,C,D…]；未加载时为空 */
  sides: Side[];
  /** 曲目不是这一版登记的，借自这里；none 是都没有，missed 是这次没问到，不存 */
  borrowed?: 'MusicBrainz' | 'Apple Music' | 'none' | 'missed';
  coverUrl?: string;
  backUrl?: string;
  /** 这一版在 Discogs 上的全部照片；封面、封底从里面挑，见 faces.ts */
  shots?: Shot[];
  /** 照片只拍了标芯，没有封套：装在纸袋里 */
  bare?: boolean;
  /** 每一面真标芯的照片，认得准的才有 */
  labels?: (string | undefined)[];
  /** 真的厂牌纸袋的照片，正面和背面（没有背面的两面一样）。照片中间就是露出标芯的圆孔 */
  bagUrl?: string;
  bagBack?: string;
  /** 别处（Cover Art Archive）写明是这一版封底的图，见 back.ts */
  knownBack?: string;
  /** 折门封套打开以后里面的照片，一张横跨左右两面 */
  gateUrl?: string;
  /** 备注里写明了有图片封套 */
  pictured?: true;
  /** 描述里没有写明、由程序补上的字段 */
  assumed?: string[];
}

/** 一张照片：大图、小图、长宽 */
export interface Shot { u: string; t: string; w: number; h: number }

export interface Album {
  id: string;
  source: 'picks' | 'musicbrainz' | 'discogs' | 'archive';
  title: string;
  artist: string;
  year: string;
  genre: string;
  coverUrl?: string;
  /** coverUrl 打不开时改用的 */
  spareUrl?: string;
  /** 译名等，只用于搜索 */
  alias?: string;
  /** 华语、日本的艺人：先去当地的 Apple 店里找封面和试听 */
  home?: 'zh' | 'ja';
  /** 封面的主要颜色，书脊和标芯跟着它走 */
  palette?: string[];
  /** 当年没有画封面，只有纸套。列表里用唱片本身的照片或所在专辑的封面，3D 里不贴 */
  plain?: boolean;
  /** 单曲或 EP；专辑不写 */
  kind?: 's' | 'e';
  apple?: { id: number; store: string; /** 店里写的艺人名，日本区常写成日文 */ who?: string };
  /** 同一张专辑在 MusicBrainz 上的编号，用来取封面和版本 */
  mb?: string;
  link?: string;
  /** 没有黑胶资料：曲目来自这里，分面和规格是估的。none 是连曲目也没有 */
  guess?: 'Apple Music' | 'MusicBrainz' | 'none' | 'missed';
  /** 先展示哪个版本 */
  star?: string;
  pressings: Pressing[];
}
