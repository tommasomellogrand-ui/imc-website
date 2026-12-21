const elements=['Fuoco','Ghiaccio','Terra','Fulmine','Energia','Aria']
const powers=['scalda','gela','sposta','illumina','incanta','soffia via']
const colors=['#fa6041','#50c8ff','#65cd86','#ffbb22','#bf89ff','#95dce0']
const awards=[100,120,130,140,150,160,200]
let seals='INSIEME'
const realms={
 ninja:{name:'Ninja Club',about:'Salva il drago dei sette sigilli',final:'Custode del Drago',secret:'INSIEME',tint:'#ed4556',bg:'#7e235f',suit:0},
 space:{name:'Posta stellare',about:'Riaccendi le stelle con Ada',final:'Pilota delle stelle',secret:'PIANETA',tint:'#588fff',bg:'#34247b',suit:5},
 reef:{name:'Baia delle sirene',about:'Ritrova le note perdute di Nila',final:'Voce dell’oceano',secret:'CORALLO',tint:'#07bdc5',bg:'#146699',suit:1},
 dino:{name:'Valle dei dinosauri',about:'Aiuta Pip a ritrovare il branco',final:'Custode della valle',secret:'FOSSILE',tint:'#76c758',bg:'#16755d',suit:2},
 magic:{name:'Regno degli unicorni',about:'Riporta i colori nel regno di Luna',final:'Custode dei colori',secret:'INCANTO',tint:'#ee73bc',bg:'#7331b4',suit:7}
}
const emblems={
ninja:'<circle cx="60" cy="61" r="44" fill="#26223c"/><path fill="#fa3853" d="M92 43l25-31-3 23-10 8 13 6-7 12zM17 51Q29 19 96 36L104 55Q68 40 17 51Z"/><rect x="24" y="52" width="72" height="29" rx="14" fill="#ffce88"/><path d="M35 61l12 6m35-6-12 6" stroke-width="7"/>',
space:'<g transform="rotate(32 60 60)"><path fill="#ff9d22" d="M43 83Q37 101 60 117Q83 99 77 83Z"/><path fill="#ffe65a" d="M54 82L60 108 68 82"/><path fill="#fa4754" d="M37 53L20 72V95L60 73 100 95V72L83 53"/><path fill="#f3f6ff" d="M40 89Q24 38 60 3Q96 38 80 89Z"/><path fill="#f94857" d="M41 33Q50 11 60 3Q73 16 79 33Z"/><circle cx="60" cy="56" r="13" fill="#36c8f3"/><path stroke="white" d="M53 54l5-5"/></g>',
reef:'<path fill="#bd72df" d="M11 68Q60 36 109 68Q96 109 60 108Q24 109 11 68Z"/><path fill="#ffabd2" d="M45 87Q-14 66 13 39Q13 18 37 21Q59-2 82 21Q108 16 108 40Q135 63 77 88Z"/><path stroke="#b53f8b" d="M16 40L51 80 38 22 58 79 82 21 68 81 108 40"/><path fill="#fa5ca1" d="M11 69Q53 55 109 69Q64 111 11 69"/><circle fill="#fff9de" cx="60" cy="65" r="23"/><path stroke="#ffa6b9" d="M46 63q0-9 10-11"/><circle fill="#fff" cx="89" cy="14" r="6"/>',
dino:'<path fill="#ffa746" d="M34 22l17-18 17 14 19-9 2 22 21 4-12 23 14 9-22 13"/><path fill="#7be487" d="M75 109L38 108 42 79Q8 79 9 56Q9 39 27 38Q30 12 61 14Q96 17 95 53L95 82Q95 100 110 107Z"/><path fill="#fff69a" d="M41 79Q65 73 70 104H38Z"/><path fill="#fff" d="M15 64Q46 73 69 60Q55 95 15 64Z"/><circle cx="55" cy="40" r="8" fill="#271947"/><circle cx="52" cy="37" r="3" stroke="none" fill="white"/><circle cx="22" cy="52" r="2"/><path stroke="#21957d" stroke-width="8" d="M80 40l6 1M81 57l6 1"/>',
magic:'<path fill="#ae72ff" d="M44 22C111 0 99 62 116 71L103 74L111 102Q68 119 61 78Z"/><path fill="#ff8cd7" d="M57 25Q99 42 83 63Q76 73 96 86Q65 88 61 61Z"/><path fill="#fff8eb" d="M42 96L55 70Q17 96 7 70Q3 55 28 44L43 22L57 23L67 5Q81 18 72 35Q60 54 74 75L89 100Q65 113 42 96Z"/><path fill="#ffcb46" d="M33 35L16 4 48 24Z"/><path fill="#fb74be" d="M30 43Q29 12 63 22Q59 50 30 43Z"/><path stroke-width="6" d="M41 53q6 8 12-1"/><circle cx="18" cy="65" r="2"/>'
}
function badge(key){
 return svg('0 0 120 120','<g stroke="#281941" fill="none" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+emblems[key]+'</g>','emblem')
}
const extras={
 space:'<path d="M39 142L43 106H97L101 142Z" fill="#f1fafc"/><rect x="49" y="116" width="41" height="24" rx="3" fill="#56688c"/><path d="M54 123h15" stroke="#57ebff"/><circle cx="81" cy="129" r="5" fill="#ff5555"/><path d="M31 73C9-14 129-8 109 73" fill="none" stroke="#41405a" stroke-width="11"/><rect x="20" y="56" width="14" height="29" rx="6" fill="#31cefd"/><rect x="106" y="56" width="14" height="29" rx="6" fill="#31cefd"/>',
 reef:'<path fill="#18c6c8" d="M35 135Q70 152 105 135L99 164Q65 175 40 164Z"/><path fill="#ffa5de" d="M70 138Q41 132 50 117Q61 107 70 119Q81 107 90 117Q99 132 70 138Z"/><circle cx="70" cy="129" r="7" fill="#fff9d8"/><path fill="#fb8ebe" d="M32 44L19 30L29 21L39 26L45 18L56 29L45 41Z"/><circle cx="35" cy="32" r="5" fill="#fff4ba"/>',
 dino:'<path fill="#fdc985" d="M41 105L62 112V149H35ZM99 105L78 112V149H105Z"/><path d="M39 127h18m25 0h18"/><path fill="#dc9648" d="M31 32L40 10H99L109 32"/><path fill="#ffcf7e" d="M12 32Q70 24 128 32L115 40Q68 37 24 40Z"/><path fill="#73ce65" d="M64 29L78 14L86 24L70 30Z"/>',
 magic:'<path fill="#ffcb43" d="M36 29L32 11L57 23L70 2L83 23L108 11L104 29Q70 34 36 29Z"/><path fill="#9d61fb" d="M63 21L70 12L77 21L70 29Z"/><path fill="#fff99c" d="M70 106L76 118L91 120L80 130L82 144L70 138L58 144L60 130L49 120L64 118Z"/>'
}
const outfit=(avatar,key)=>(key==='ninja'||key==='ninjago')?avatar:{...avatar,mask:0,suit:realms[key].suit}
const hue=key=>'--tint:'+realms[key].tint+';--deep:'+realms[key].bg

const doors={
 ninjago:{name:'LEGO NINJAGO',about:'Ninja e draghi',figure:'una minifigure ninja',tint:'#f74346',bg:'#8c1533',suit:0},
 'star-wars':{name:'LEGO Star Wars',about:'Pianeti e astronavi',figure:'una minifigure della galassia',tint:'#5264dd',bg:'#151354',suit:5},
 'harry-potter':{name:'LEGO Harry Potter',about:'Magia e incantesimi',figure:'una minifigure di Hogwarts',tint:'#a063ef',bg:'#48227b',suit:6},
 friends:{name:'LEGO Friends',about:'Amicizia e animali',figure:'una mini-doll di Heartlake City',tint:'#f65cab',bg:'#a31266',suit:7},
 city:{name:'LEGO City',about:'Strade e soccorsi',figure:'una minifigure della città',tint:'#16b9f1',bg:'#045ab3',suit:1}
}
const originalWorlds=Object.keys(realms)
Object.assign(realms,doors)
Object.assign(emblems,{
 ninjago:emblems.ninja,
 'star-wars':emblems.space,
 'harry-potter':'<path d="M27 107L12 92l51-52 15 15Z" fill="#aa6340"/><path d="M41 63l12 12 23-22-12-12Z" fill="#fff"/><path d="M80 5l8 24 26 6-22 13 1 25-18-17-25 8 11-22-14-20 26 3Z" fill="#ffdb4d"/><path d="M20 21v25M8 34h24m64 51v24M84 97h24" stroke="#fff"/>',
 friends:'<path d="M60 109Q2 68 6 39C9 10 43 2 60 27C78 2 111 10 114 39Q118 68 60 109Z" fill="#ffda54"/><path d="M60 91Q19 61 19 42C19 23 43 15 60 47C77 15 101 23 101 42Q101 61 60 91Z" fill="#ff568b"/><path d="M31 46q1-10 10-10" stroke="#fff" stroke-width="6"/>',
 city:'<path fill="#ffc638" d="M10 105V46H54V12H98V105Z"/><path fill="#f3faff" d="M40 104V60H8L35 33 63 60H50V104Z"/><path fill="#3989da" d="M66 26h18v14H66Zm0 26h18v14H66ZM23 72h13v30H23Zm51 32V77h16v27Z"/><path d="M4 105h109" stroke-width="7"/>'
})
extras['star-wars']=extras.space
extras['harry-potter']='<path d="M42 100Q70 115 98 100L102 112 78 117 86 143 69 147 61 117 38 111Z" fill="#aa2335"/><path d="M65 124l13-4m-10 16 13-4" stroke="#ffce47" stroke-width="5"/>'
extras.city='<path d="M20 40Q22 1 70 3Q119 1 120 40Z" fill="#ffb629"/><path d="M12 38h116v8H12Z" fill="#ffdf41"/>'
extras.friends='<path d="M70 140l-14-14c-9-12 8-20 14-9 7-11 24-3 15 9Z" fill="#fff49d"/>'
Object.assign(icons,{
 blocks:'<path d="M2 13h20v7H2zM5 5h14v8H5zM8 5V3h2v2m4 0V3h2v2m-5 8v7"/>',
 pages:'<path d="M12 6Q6 3 2 5v14q4-2 10 1 6-3 10-1V5q-4-2-10 1v14"/>',
 team:'<circle cx="8" cy="8" r="3.5"/><path d="M2 20v-1a6 6 0 0 1 12 0v1M16 5a3.5 3.5 0 0 1 0 7m1 2q5 1 5 6"/>'
})
