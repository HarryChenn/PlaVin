import { fold } from './all';
// 大家平时怎么叫：中文乐迷叫外国艺人、名盘、作曲家、电影的中文名，换成原名再搜；名字就叫乐队名或“无题”的专辑，按俗名也搜得到。只收通行的叫法。

/** 俗名挂在专辑上（Discogs 的专辑编号）。编号后面是它在 Discogs 上的名字。~ 打头的只用来搜，不写在专辑页上 */
const DUBS: Record<string, string> = {
  4300: 'Led Zeppelin IV|Led Zeppelin 4|Zoso|Four Symbols', // Led Zeppelin · Untitled
  46402: 'White Album', // The Beatles · The Beatles
  6651: 'Black Album', // Metallica · Metallica
  35266: 'Blue Album', 35285: 'Green Album', 35292: 'Red Album', // Weezer · Weezer 1994、2001、2008
  29615: 'Car|Peter Gabriel 1', 29636: 'Scratch|Peter Gabriel 2', 29662: 'Melt|Peter Gabriel 3', 29672: 'Security|Peter Gabriel 4', // 四张都叫 Peter Gabriel
  35276: 'Banana Album', // The Velvet Underground & Nico
  285033: 'Skull And Roses', // Grateful Dead · Grateful Dead
  14499: 'Brown Album', // The Band · The Band
  21695: 'Tripod', // Alice In Chains · Alice In Chains
  9649: 'Parentheses', // Sigur Rós · ( )
  23934: '~Sgt Pepper|~Sgt Peppers', 38722: '~Rumors', 10362: '~DSOTM', 11703: '~WYWH', 288153: '~MBDTF', 484590: '~GKMC', 810214: '~TPAB', // 简称和常见的另一种拼法
  4010: 'The Man Machine', 2877: 'Trans Europe Express', 3228: 'Radio Activity', // Kraftwerk 的英文名
};
let dubs: Map<string, string[]> | undefined;
/** 这张专辑的俗名，已经去掉大小写和标点 */
export const dubsOf = (id: string) => (dubs ??= new Map(Object.entries(DUBS).map(([k, v]) => [k, v.split('|').map(x => fold(x.replace('~', '')))]))).get(id);

/** 写给人看的那个俗名，专辑页上用 */
export const calledOf = (a: { id: string; source: string }) => a.source === 'discogs' && DUBS[a.id]?.[0] !== '~' ? DUBS[a.id]?.split('|')[0] : undefined;

/** 原名: 中文叫法 */
const WHO = `The Beatles:披头士 甲壳虫 披头四|The Rolling Stones:滚石乐队 滚石乐团|Pink Floyd:平克弗洛伊德|Led Zeppelin:齐柏林飞艇 齐柏林飞船|Queen:皇后乐队 皇后合唱团|Nirvana:涅槃乐队 超脱乐队|Radiohead:电台司令 收音机头 电台头
Guns N' Roses:枪花 枪与玫瑰 枪炮与玫瑰|Bob Dylan:鲍勃迪伦 巴布狄伦|David Bowie:大卫鲍伊 大卫鲍威|Michael Jackson:迈克尔杰克逊 迈克杰克逊 麦可杰克森 米高积逊|Fleetwood Mac:佛利伍麦克 弗利特伍德麦克|Eagles:老鹰乐队 老鹰合唱团|Metallica:金属乐队 金属制品合唱团
Coldplay:酷玩|Oasis:绿洲乐队 绿洲合唱团|Nina Simone:妮娜西蒙|Miles Davis:迈尔斯戴维斯 迈尔士戴维斯|John Coltrane:约翰柯川 约翰科川 约翰科尔特兰|Bill Evans:比尔埃文斯 比尔艾文斯|Chet Baker:查特贝克 切特贝克|Billie Holiday:比莉哈乐黛 比莉荷莉戴 比莉霍利戴
Ella Fitzgerald:艾拉费兹杰拉德 艾拉菲茨杰拉德|Louis Armstrong:路易斯阿姆斯特朗 路易阿姆斯壮|Duke Ellington:艾灵顿公爵|Dave Brubeck:戴夫布鲁贝克|Thelonious Monk:塞隆尼斯蒙克 塞隆尼斯孟克|Charlie Parker:查理帕克|Herbie Hancock:赫比汉考克 贺比汉考克|Norah Jones:诺拉琼斯
Frank Sinatra:弗兰克辛纳屈 法兰克辛纳屈 弗兰克辛纳特拉 辛纳屈|Elvis Presley:猫王 埃尔维斯普雷斯利|Adele:阿黛尔 爱黛儿|Taylor Swift:泰勒斯威夫特 霉霉 泰勒丝|Beyoncé:碧昂丝 碧昂斯|Rihanna:蕾哈娜|Madonna:麦当娜 玛丹娜|Britney Spears:布兰妮|Whitney Houston:惠特尼休斯顿 惠妮休斯顿
Mariah Carey:玛丽亚凯莉 玛丽亚凯利|Celine Dion:席琳迪翁 席琳狄翁|Elton John:艾尔顿约翰 埃尔顿约翰|Eric Clapton:埃里克克莱普顿 艾瑞克克莱普顿|Jimi Hendrix:吉米亨德里克斯 吉米罕醉克斯|Bruce Springsteen:布鲁斯斯普林斯汀|Stevie Wonder:史蒂夫旺德 史提夫汪达|Marvin Gaye:马文盖伊
Bob Marley:鲍勃马利 巴布马利|Carpenters:卡朋特 木匠兄妹|Simon Garfunkel:西蒙和加芬克尔 西蒙与加芬克尔 赛门与葛芬柯|ABBA:阿巴乐队 阿巴合唱团|Bee Gees:比吉斯|The Doors:大门乐队 门户乐队|Velvet Underground:地下丝绒 地下天鹅绒|The Smiths:史密斯乐队 史密斯合唱团|Joy Division:快乐分裂 欢乐分裂
New Order:新秩序乐队|Depeche Mode:赶时髦乐队 流行尖端|The Cure:治疗乐队 怪人合唱团|Blur:模糊乐队|Suede:山羊皮 麂皮合唱团|Pulp:果浆乐队|Muse:缪斯乐队|Green Day:绿日乐队 绿日|Linkin Park:林肯公园|Red Hot Chili Peppers:红辣椒乐队 红辣椒 呛红辣椒|Pearl Jam:珍珠果酱
Foo Fighters:喷火战机 幽浮一族|Aerosmith:史密斯飞船|Bon Jovi:邦乔维 邦乔飞|Deep Purple:深紫乐队 深紫色乐队|Black Sabbath:黑色安息日|Iron Maiden:铁娘子乐队 铁娘子|Judas Priest:犹大圣徒 犹大祭司|The Clash:冲撞乐队 碰撞乐队 冲击合唱团|Sex Pistols:性手枪|Ramones:雷蒙斯
The Who:谁人乐队 何许人合唱团|The Kinks:奇想乐队 奇想合唱团|The Beach Boys:海滩男孩 沙滩男孩|The Police:警察乐队 警察合唱团|Sting:斯汀|Dire Straits:恐怖海峡 险峻海峡|Genesis:创世纪乐队 创世记乐队|King Crimson:深红之王 绯红之王 克里姆森国王|Kraftwerk:发电站乐队 电力站乐队|Daft Punk:蠢朋克 傻瓜庞克
Massive Attack:大举进攻 强烈冲击|Portishead:波蒂斯黑德|Björk:比约克 碧玉|Sigur Rós:胜利玫瑰|Enya:恩雅|Sade:莎黛|Amy Winehouse:艾米怀恩豪斯 艾美怀恩豪斯|Billie Eilish:碧梨 比莉艾利什 怪奇比莉|Lana Del Rey:拉娜德雷 打雷姐|Ed Sheeran:艾德希兰 黄老板|Bruno Mars:布鲁诺马尔斯 火星人布鲁诺
Justin Bieber:贾斯汀比伯 小贾斯汀|Katy Perry:凯蒂佩里 水果姐|Ariana Grande:爱莉安娜格兰德|Harry Styles:哈里斯泰尔斯|Arctic Monkeys:北极猴子|The White Stripes:白色条纹|The Black Keys:黑键乐队|Kanye West:坎耶维斯特 侃爷 肯伊威斯特|Eminem:埃米纳姆 痞子阿姆|Kendrick Lamar:肯德里克拉马尔
The Cranberries:小红莓乐队 小红莓 卡百利|Westlife:西城男孩|Backstreet Boys:后街男孩 新好男孩|Scorpions:蝎子乐队|Van Halen:范海伦|Rush:匆促乐队|Styx:冥河乐队|Leonard Cohen:莱昂纳德科恩 李欧纳柯恩|Neil Young:尼尔杨|Joni Mitchell:琼尼米切尔 琼妮米歇尔|Nick Drake:尼克德雷克|Lou Reed:卢里德 路瑞德
Patti Smith:帕蒂史密斯|Nick Cave:尼克凯夫|Van Morrison:范莫里森|Paul McCartney:保罗麦卡特尼|John Lennon:约翰列侬 约翰蓝侬|George Harrison:乔治哈里森|Phil Collins:菲尔柯林斯|George Michael:乔治迈克尔|Wham!:威猛乐队 威猛合唱团|Duran Duran:杜兰杜兰|Pet Shop Boys:宠物店男孩|Tears For Fears:惊惧之泪
Johnny Cash:约翰尼卡什 强尼凯许|John Denver:约翰丹佛|Tina Turner:蒂娜特纳|Aretha Franklin:艾瑞莎富兰克林 艾丽莎富兰克林|Ray Charles:雷查尔斯|James Brown:詹姆斯布朗|Diana Ross:戴安娜罗斯|Nat King Cole:纳京高 纳金高|Sarah Brightman:莎拉布莱曼|Andrea Bocelli:安德烈波切利 波切利|Yanni:雅尼|Secret Garden:神秘园|Enigma:英格玛
Buena Vista Social Club:乐士浮生录|Piazzolla:皮亚佐拉 皮亚左拉|João Gilberto:若昂吉尔伯托|Stan Getz:斯坦盖茨 史坦盖茨|Sonny Rollins:桑尼罗林斯|Keith Jarrett:基思贾勒特 奇斯杰瑞特 凯斯杰瑞特|Pat Metheny:帕特麦席尼 派特麦席尼|Chick Corea:奇克柯瑞亚|Diana Krall:戴安娜克瑞儿 黛安娜克瑞儿|Weather Report:气象报告乐队|Charles Mingus:查尔斯明格斯|Oscar Peterson:奥斯卡彼得森|Sarah Vaughan:莎拉沃恩|Kenny G:肯尼基
Cigarettes After Sex:事后烟|Nine Inch Nails:九寸钉|Marilyn Manson:玛丽莲曼森|Rage Against The Machine:暴力反抗机器 讨伐体制|Slipknot:活结乐队|The Killers:杀手乐队|Imagine Dragons:梦龙乐队|Maroon 5:魔力红|Kings Of Leon:莱昂国王|My Chemical Romance:我的化学浪漫|The Chemical Brothers:化学兄弟|Brian Eno:布莱恩伊诺|Philip Glass:菲利普格拉斯
Tangerine Dream:橘梦乐团|Supertramp:超级流浪汉|Creedence Clearwater Revival:清水复兴合唱团 清水复兴乐队|The Byrds:飞鸟乐队|Santana:桑塔纳乐队 山塔那|Cream:奶油乐队|Janis Joplin:詹尼斯乔普林 贾妮斯乔普林|Carole King:卡洛尔金 卡洛金|Talking Heads:传声头像|R.E.M.:快速眼动|Sonic Youth:音速青年|Pixies:小妖精乐队
My Bloody Valentine:我的血腥情人节 我血腥的情人节|Cocteau Twins:极地双子星|Smashing Pumpkins:碎南瓜|Soundgarden:声音花园|Weezer:威瑟乐队|Beastie Boys:野兽男孩|Public Enemy:人民公敌乐队 全民公敌|Wu-Tang Clan:武当派|Snoop Dogg:史努比狗狗|Black Eyed Peas:黑眼豆豆|Destiny's Child:天命真女|Take That:接招合唱团|One Direction:单向乐队 单向组合|BTS:防弹少年团|Spice Girls:辣妹组合`;
const COMPOSERS = `Bach:巴赫|Beethoven:贝多芬|Mozart:莫扎特 莫札特|Chopin:肖邦 萧邦|Tchaikovsky:柴可夫斯基 柴科夫斯基|Debussy:德彪西 德布西|Vivaldi:维瓦尔第 韦瓦第|Brahms:勃拉姆斯 布拉姆斯|Schubert:舒伯特|Schumann:舒曼|Mahler:马勒|Rachmaninoff:拉赫玛尼诺夫 拉赫曼尼诺夫|Stravinsky:斯特拉文斯基|Dvořák:德沃夏克 德弗札克|Satie:萨蒂|Ravel:拉威尔|Shostakovich:肖斯塔科维奇 萧士塔高维奇|Haydn:海顿|Handel:亨德尔 韩德尔|Paganini:帕格尼尼|Liszt:李斯特|Wagner:瓦格纳 华格纳|Verdi:威尔第|Puccini:普契尼|Mendelssohn:门德尔松 孟德尔颂|Sibelius:西贝柳斯 西贝流士|Bruckner:布鲁克纳|Prokofiev:普罗科菲耶夫
Karajan:卡拉扬|Glenn Gould:格伦古尔德 古尔德 顾尔德|Bernstein:伯恩斯坦|Pavarotti:帕瓦罗蒂|Maria Callas:玛丽亚卡拉斯 卡拉丝|Yo-Yo Ma:马友友|Rostropovich:罗斯特罗波维奇|Horowitz:霍洛维茨|Heifetz:海菲兹|Berliner Philharmoniker:柏林爱乐|Wiener Philharmoniker:维也纳爱乐|Morricone:莫里康内 莫利克奈|John Williams:约翰威廉姆斯|Hans Zimmer:汉斯季默|Vangelis:范吉利斯
Grieg:格里格 葛利格|Elgar:埃尔加 艾尔加|Holst:霍尔斯特|Rimsky-Korsakov:里姆斯基科萨科夫 林姆斯基高沙可夫|Berlioz:柏辽兹 白辽士|Bizet:比才|Rossini:罗西尼|Mussorgsky:穆索尔斯基 穆索斯基|Bartók:巴托克 巴尔托克|Carl Orff:奥尔夫|Saint-Saëns:圣桑|Telemann:泰勒曼|Scarlatti:斯卡拉蒂|Johann Strauss:约翰施特劳斯 约翰史特劳斯|Richard Strauss:理查施特劳斯 理查史特劳斯|Gershwin:格什温 盖希文|Steve Reich:史蒂夫莱奇 史提夫莱许|John Cage:约翰凯奇|Max Richter:马克斯里希特|Einaudi:艾奥迪 鲁多维科艾奥迪|Arvo Pärt:阿沃帕特
Martha Argerich:阿格里奇 阿格丽希 阿格丽奇|Rubinstein:鲁宾斯坦 鲁宾斯坦|Sviatoslav Richter:里赫特 李赫特|Pollini:波利尼 波里尼|Claudio Arrau:阿劳|Kempff:肯普夫 肯普|Brendel:布伦德尔|Ashkenazy:阿什肯纳齐|Barenboim:巴伦博伊姆 巴伦波因|Van Cliburn:范克莱本 克莱本|Oistrakh:奥伊斯特拉赫 欧伊斯特拉赫|Milstein:米尔斯坦|Menuhin:梅纽因 曼纽因|Perlman:帕尔曼|Anne-Sophie Mutter:穆特|Jacqueline Du Pré:杜普蕾 杜普雷 杰奎琳杜普蕾|Casals:卡萨尔斯 卡萨斯|Segovia:塞戈维亚|John Williams Guitar:约翰威廉姆斯吉他
Abbado:阿巴多|Solti:索尔蒂 萧提|Furtwängler:富特文格勒 福特万格勒|Toscanini:托斯卡尼尼|Celibidache:切利比达克 切利比达奇|Carlos Kleiber:小克莱伯 卡洛斯克莱伯|Kleiber:克莱伯|Karl Böhm:卡尔伯姆 卡尔贝姆 伯姆 贝姆|Klemperer:克伦佩勒|Stokowski:斯托科夫斯基|Bruno Walter:布鲁诺瓦尔特 瓦尔特|Carreras Domingo Pavarotti:世界三大男高音 三大男高音|Domingo:多明戈|Caruso:卡鲁索
London Symphony Orchestra:伦敦交响乐团|Chicago Symphony:芝加哥交响乐团|New York Philharmonic:纽约爱乐|Boston Symphony:波士顿交响乐团|Philadelphia Orchestra:费城管弦乐团`;
/** 专辑、名曲和电影的中文名。只收几个字就说得清是哪一张的，“英雄”“墙”这种太常见的不收 */
const TITLES = `The Beatles White Album:白色专辑|The Dark Side Of The Moon:月之暗面 月球的暗面 月亮的暗面|Pink Floyd The Wall:迷墙|Wish You Were Here:愿你在此|Abbey Road:艾比路 艾比大道|Sgt. Pepper's Lonely Hearts Club Band:佩珀军士 胡椒军士 花椒军曹|Rubber Soul:橡皮灵魂 橡胶灵魂|Hotel California:加州旅馆 加州旅店 加利福尼亚旅馆|OK Computer:好吧电脑|The Queen Is Dead:女王已死|A Night At The Opera:歌剧院之夜 歌剧之夜|Bohemian Rhapsody:波西米亚狂想曲|Highway 61 Revisited:重返61号公路 重访61号公路|Ziggy Stardust:齐格星尘 基吉星尘|Kind Of Blue:泛蓝调调 有点忧郁 泛蓝调|A Love Supreme:至高无上的爱 崇高的爱|Blue Train Coltrane:蓝色列车|London Calling:伦敦呼叫 伦敦召唤|Bridge Over Troubled Water:忧愁河上的桥 恶水上的大桥 忧郁河上的桥|Pet Sounds:宠物之声 宠物声音|Purple Rain:紫雨|Born In The U.S.A.:生于美国 生在美国|The Joshua Tree:约书亚树|Unknown Pleasures:未知的快乐 未知的愉悦|The Köln Concert:科隆音乐会 科隆演奏会|Master Of Puppets:木偶大师 傀儡大师|Hybrid Theory:混合理论|American Idiot:美国白痴|Like A Virgin:宛如处女 宛若处女|Trans Europa Express:欧洲特快|Tubular Bells:管钟
Beethoven Symphony 5:命运交响曲|Beethoven Symphony 6:田园交响曲|Beethoven Symphony 3:英雄交响曲|Beethoven Symphony 9:合唱交响曲 欢乐颂|Beethoven Piano Concerto 5:皇帝协奏曲 皇帝钢琴协奏曲|Beethoven Pathetique:悲怆奏鸣曲|Dvořák Symphony 9:自新大陆交响曲 新大陆交响曲 新世界交响曲 自新大陆|Tchaikovsky Symphony 6:悲怆交响曲|Rimsky Scheherazade:天方夜谭 舍赫拉查德 舍赫拉查达|Holst Planets:行星组曲|Saint-Saëns Carnival Animals:动物狂欢节 动物嘉年华|Bizet Carmen:卡门|Mozart Zauberflöte:魔笛|Mozart Figaro:费加罗的婚礼 费加洛的婚礼|Mozart Don Giovanni:唐璜 唐乔望尼|Handel Messiah:弥赛亚|Bach Cello:巴赫无伴奏大提琴组曲 无伴奏大提琴组曲 巴赫无伴奏大提琴|Bach Brandenburg:勃兰登堡协奏曲 布兰登堡协奏曲|1812 Overture:1812序曲|Aranjuez:阿兰胡埃斯协奏曲 阿兰胡斯协奏曲 阿兰费兹协奏曲|Clair De Lune:德彪西月光 德布西月光|Peer Gynt:培尔金特 皮尔金组曲|William Tell:威廉退尔|Handel Water Music:水上音乐|Trout Quintet:鳟鱼五重奏|Schubert Winterreise:冬之旅|Symphonie Fantastique:幻想交响曲|Tchaikovsky Sleeping Beauty:睡美人|Tosca Puccini:托斯卡|Puccini Bohème:波西米亚人 艺术家的生涯|Verdi Rigoletto:弄臣|Verdi Aida:阿依达
Goldberg Variations:哥德堡变奏曲 郭德堡变奏曲|Swan Lake:天鹅湖|Nutcracker:胡桃夹子|Moonlight Sonata:月光奏鸣曲|Rite Of Spring:春之祭|Bolero Ravel:波莱罗|Well-Tempered Clavier:平均律|Four Seasons Vivaldi:四季小提琴协奏曲|Pictures At An Exhibition:图画展览会 展览会之画|Rhapsody In Blue:蓝色狂想曲|Blue Danube:蓝色多瑙河|Carmina Burana:布兰诗歌|La Traviata:茶花女|Madama Butterfly:蝴蝶夫人|Turandot:图兰朵 杜兰朵|Also Sprach Zarathustra:查拉图斯特拉如是说|Peter And The Wolf:彼得与狼
Star Wars:星球大战 星际大战|The Godfather:教父|Blade Runner:银翼杀手|Pulp Fiction:低俗小说|The Sound Of Music:音乐之声|Saturday Night Fever:周末夜狂热 周末狂欢夜|La La Land:爱乐之城|Interstellar:星际穿越|Inception:盗梦空间|Titanic:泰坦尼克号|The Lion King:狮子王|In The Mood For Love:花样年华|The Last Emperor:末代皇帝|Merry Christmas Mr. Lawrence:圣诞快乐劳伦斯先生 战场上的圣诞快乐|Evangelion:新世纪福音战士 福音战士|The Lord Of The Rings:指环王 魔戒|Harry Potter:哈利波特|Jurassic Park:侏罗纪公园|Taxi Driver:出租车司机|The Good, The Bad And The Ugly:黄金三镖客|A Clockwork Orange:发条橙|2001 A Space Odyssey:2001太空漫游|Trainspotting:猜火车|Spirited Away:千与千寻 神隐少女|My Neighbor Totoro:龙猫`;
/** 歌名 */
const SONGS = `The Sound Of Silence:寂静之声|Scarborough Fair:斯卡布罗集市 斯卡保罗集市|Stairway To Heaven:天堂阶梯 通往天堂的阶梯 天国的阶梯|Yesterday Once More:昨日重现|Hey Jude:嘿朱迪 嗨朱迪|Norwegian Wood:挪威的森林|Strawberry Fields Forever:永远的草莓地|Like A Rolling Stone:像一块滚石 像滚石一样|Blowin' In The Wind:答案在风中飘 答案在风中飘扬|Knockin' On Heaven's Door:敲开天堂的门 敲开天堂之门|November Rain:十一月的雨 十一月雨|Smells Like Teen Spirit:少年心气|Take Me Home, Country Roads:乡村路带我回家|Unchained Melody:人鬼情未了 奔放的旋律|My Heart Will Go On:我心永恒|Right Here Waiting:此情可待|Careless Whisper:无心快语 无心低语|Last Christmas:去年圣诞节|Moon River:月亮河|Autumn Leaves:秋叶 枯叶|Fly Me To The Moon:带我飞向月球 带我飞到月球|La Vie En Rose:玫瑰人生|Amazing Grace:奇异恩典|El Condor Pasa:老鹰之歌|Dancing Queen:舞蹈皇后|Billie Jean:比利珍|I Will Survive:我会活下去|What A Wonderful World:多么美好的世界 美好的世界|Singin' In The Rain:雨中曲|Edelweiss:雪绒花|Auld Lang Syne:友谊地久天长|Für Elise:致爱丽丝 献给爱丽丝|Air On The G String:G弦上的咏叹调|Canon Pachelbel:帕赫贝尔卡农|Merry-Go-Round Of Life:人生的旋转木马|Flight Of The Bumblebee:野蜂飞舞 大黄蜂的飞行`;
/** 跟着上面的名字一起打的词。单独打不算 */
const ALONG = 'Cello:大提琴|Violin:小提琴|Piano:钢琴|Symphony:交响曲|Concerto:协奏曲|Sonata:奏鸣曲|Waltz:圆舞曲|Four Seasons:四季|Nocturnes:夜曲|Requiem:安魂曲|Quartet:四重奏|Quintet:五重奏|Suite:组曲|Overture:序曲|Études:练习曲|Preludes:前奏曲|Ballades:叙事曲|Mazurkas:玛祖卡|Polonaises:波兰舞曲|Guitar:吉他|Opera:歌剧|Live:现场版 现场|Greatest Hits:精选集 精选|Soundtrack:电影原声带 电影原声 原声带 原声大碟 原声|:的专辑 专辑 唱片 黑胶 乐队 乐团 合唱团 的';
/** 艺人的缩写和绰号 */
const SHORT: Record<string, string> = { rhcp: 'Red Hot Chili Peppers', ratm: 'Rage Against The Machine', ccr: 'Creedence Clearwater Revival', nin: 'Nine Inch Nails', elo: 'Electric Light Orchestra', gnr: "Guns N' Roses", mbv: 'My Bloody Valentine', atcq: 'A Tribe Called Quest', soad: 'System Of A Down', qotsa: 'Queens Of The Stone Age', csny: 'Crosby, Stills, Nash & Young', ymo: 'Yellow Magic Orchestra', tupac: '2Pac', biggie: 'The Notorious B.I.G.', 'biggie smalls': 'The Notorious B.I.G.', 'notorious big': 'The Notorious B.I.G.', 'the notorious big': 'The Notorious B.I.G.', elvis: 'Elvis Presley', kgatlw: 'King Gizzard And The Lizard Wizard', bjm: 'The Brian Jonestown Massacre' };
/** 厂牌的中文叫法和缩写。同一家登记成几个名字的，用分号隔开 */
const MAKERS = `Rock Records:滚石 滚石唱片|PolyGram;Polydor:宝丽金|Polydor:宝丽多|Sony Music;CBS/Sony:索尼 新力|Warner Bros. Records;Warner Music;WEA:华纳 华纳唱片|Universal Music;Universal:环球 环球唱片|EMI;百代唱片;Pathé:百代|Blue Note:蓝音符 蓝调之音|Deutsche Grammophon:德意志留声机 dg dgg|Philips:飞利浦|Decca:迪卡|Columbia:哥伦比亚|Motown:摩城|Atlantic:大西洋唱片|Capitol Records:国会唱片|Virgin:维京 维京唱片|Мелодия:旋律唱片 melodiya|Modern Sky:摩登天空|Maybe Mars:兵马司|中国唱片:中唱|Leico Record:丽歌 丽歌唱片|Kolin:歌林 歌林唱片|Cinepoly:新艺宝|His Master's Voice:hmv`;
let makers: Map<string, string[]> | undefined;
export const makersOf = (q: string): string[] => (makers ??= new Map(MAKERS.split('|').flatMap(x => { const [l, k] = x.split(':'); return k.split(' ').map(y => [fold(y), l.split(';')] as const); }))).get(fold(q)) ?? [];
/** 打头的是缩写就换成全名，后面的照旧：rhcp californication */
export function spelt(q: string): string { const w = fold(q).split(' '); for (let n = Math.min(3, w.length); n; n--) { const to = SHORT[w.slice(0, n).join(' ')]; if (to) return [to, ...w.slice(n)].join(' '); } return ''; }
const flat = (s: string) => fold(s).replace(/ /g, ''), read = (s: string) => s.split(/[|\n]/).flatMap(x => { const [to, l] = x.split(/:(?=[^:]*$)/); return l.split(' ').map(k => [flat(k), to] as const); }).sort((a, b) => b[0].length - a[0].length);
let main: (readonly [string, string])[] | undefined, along: typeof main;
/** 打的是中文叫法，换成原名；认不全的返回空，照原样搜 */
export function nicked(q: string): string {
  if (!/[\u4e00-\u9fff]/.test(q)) return ''; main ??= read([WHO, COMPOSERS, TITLES, SONGS].join('\n')); along ??= read(ALONG);
  // 不说是谁的，就是贝多芬那首
  if (/^第? ?九(交响曲|交響曲)$/.test(fold(q))) return 'Beethoven Symphony 9';
  let s = fold(q).replace(/(?<=[\u4e00-\u9fff]) (?=[\u4e00-\u9fff])/g, ''), hit = false; const got: string[] = []; const swap = (l: typeof main, first: boolean) => { for (const [k, to] of l!) if (s.includes(k)) { s = s.replace(k, to ? ` \x01${got.push(to) - 1}\x01 ` : ' '); hit ||= first; } };
  swap(main, true); if (!hit) return '';
  // 人名后面只写了第几的，说的是交响曲：贝多芬 第五
  s = s.replace(/(\x01 ?第 ?(?:[一二三四五六七八九]|\d{1,2}))(?: ?号)?(?= *$)/, '$1交响曲');
  // 第九交响曲、第 2 号钢琴协奏曲 → Symphony 9、Piano Concerto 2
  s = s.replace(/第 ?([一二三四五六七八九]|\d{1,2}) ?号?((?:大|小)?提?琴?钢?琴?(?:交响曲|协奏曲|奏鸣曲))/g, (_, n, w) => `${w} \x02${'一二三四五六七八九'.indexOf(n) + 1 || n} `); swap(along, false); if (/[\u4e00-\u9fff]/.test(s)) return '';
  // “披头士白色专辑”：后一个里已经带着乐队名，前面那个就不用了
  const said = got.map(fold), spare = (i: number) => said.some((x, j) => j !== i && x !== said[i] && ` ${x} `.includes(` ${said[i]} `));
  return s.replace(/\x01(\d+)\x01/g, (_, i) => spare(+i) ? '' : got[+i]).replace(/\x02/g, '').replace(/ +/g, ' ').trim();
}
