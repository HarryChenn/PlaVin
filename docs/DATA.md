# 每月换新的做法

资料来自 Discogs 每月 1 日公开的整份数据（CC0）。GitHub Actions 下载不了（对方拒绝），要在自己的电脑上做，或者在 Claude Code 里做。要 Node 22、Go 和 40 GB 空的磁盘，全程两三个小时。

下面的 `D` 是期号（比如 `20270101`），`W` 是放中间文件的目录，`DATA` 是 [PlaVin-data](https://github.com/HarryChenn/PlaVin-data) 的克隆，已经切到新开的 `discogs-$D` 分支。命令都在代码仓库的根目录跑。

## 一、下载

```bash
bash tools/dump/get.sh $D $W
```

## 二、CD

提取：专辑、版本、曲目，再取风格、条码，和每张专辑自己的年份、流派（各个版本标的合起来不准：有一版标错，整张都跟着沾上）。

```bash
sh tools/dump/run.sh $W/discogs_${D}_releases.xml.gz $W/cd cd
```

```bash
sh tools/dump/run.sh $W/discogs_${D}_releases.xml.gz $W/cd styles cd && sh tools/dump/run.sh $W/discogs_${D}_releases.xml.gz $W/cd barcodes cd && sh tools/dump/run.sh $W/discogs_${D}_releases.xml.gz $W/cd masters cd
```

有多少人收藏，用来排先后（整份数据里没有，向 Discogs 的接口取；能随时停，再跑接着取）：

```bash
node tools/fetch-all.mjs $W/have-lp; node tools/fetch-cd.mjs $W/have-cd
```

做索引，都写进 `$W/cd-site`（先把没压过的切片链接过去，做编号索引时要读）：

```bash
mkdir -p $W/cd-site && ln -sfn $W/cd/a $W/cd-site/a
```

```bash
node --max-old-space-size=12000 tools/pack-cd.mjs $W/cd $W/have-lp,$W/have-cd $D $W/cd-site
```

```bash
export FIND=$W/cd-site; node --max-old-space-size=8000 tools/pack-songs.mjs $W/cd $W/have-lp,$W/have-cd $D; node --max-old-space-size=8000 tools/pack-codes.mjs; node --max-old-space-size=8000 tools/pack-labels.mjs; node --max-old-space-size=8000 tools/pack-styles.mjs $W/cd/styles.tsv; node --max-old-space-size=8000 tools/pack-bars.mjs $W/cd/bars.tsv
```

```bash
node --max-old-space-size=8000 tools/cd-list.mjs $W/cd $W/have-lp,$W/have-cd $W/cd-site
```

最后压版本和曲目（四个线程，半小时），打成包放进资料仓库，顺便写好 `cd.json`：

```bash
node tools/press.mjs $W/cd $W/cd-site
```

```bash
node tools/ship-cd.mjs $W/cd-site $DATA/cd $D $W/cd.json
```

`$DATA/cd` 提交、推送到 `discogs-$D` 分支。先在本机看一遍：

```bash
CD_DATA=$W/cd-site npm run dev
```

没问题就把 `$W/cd.json` 放到 PlaVin-data 的 `main` 分支推上去，那边的 Actions 会取包、核对、发布。测试用的小样本也重抄一份：

```bash
npm run build && node tools/cd-sample.mjs $W/cd-site
```

## 三、黑胶

步骤写在 `CLAUDE.md` 的数据那一段和各个脚本开头：`tools/dump` 提取（最后也加跑一次 `masters`，写到同一个工作目录）→ `pack-find` → `pack-songs` → `pack-codes` → `pack-labels` → `pack-styles` → `pack-bars` → `pack-notes`。包放进资料仓库的 `vinyl/`，把 `tools/find.json` 里的期号、文件名和校验和改掉，走一遍测试再合并到 `main`。

跟着期号变的几份目录也重跑：`tools/han.mjs`、`tools/fit-speed.mjs`。

## 四、收尾

网站上搜几张、放一张，黑胶和 CD 都试过，再删掉资料仓库里的旧分支。
