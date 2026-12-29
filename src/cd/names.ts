/** 场景自带哪一台 CD 机，按那个场景里唱机的编号对。名字单独放一份：场景面板、预取模型时用不着整台机器的数据 */
export const MACHINES: Record<string, { id: string; name: string; zh?: string }> = {
  slim: { id: 'apollo', name: 'Rega Apollo' }, idler: { id: 'cd100', name: 'Philips CD100' }, radial: { id: 'bs3000', name: 'B&O BeoSound 3000' }, direct: { id: 'slp1200', name: 'Technics SL-P1200' }, garrard: { id: 'cdp101', name: 'Sony CDP-101' }, sondek: { id: 'muji', name: 'MUJI CD Player', zh: '无印良品 CD 机' }, evo: { id: 'd50', name: 'Sony D-50' },
};
export const machineOf = (deck: string) => MACHINES[deck] ?? MACHINES.garrard;
