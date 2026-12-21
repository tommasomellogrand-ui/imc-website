const $=s=>document.querySelector(s)
const svg=(v,s,cls='')=>'<svg class="'+cls+'" aria-hidden="true" viewBox="'+v+'" xmlns="http://www.w3.org/2000/svg">'+s+'</svg>'
const icons={
sound:'<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
mute:'<path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor"/><path d="m16 10 5 5m0-5-5 5"/>',
parent:'<circle cx="12" cy="7" r="4"/><path d="M4 21q0-8 8-8t8 8z"/>',
lock:'<rect x="5" y="10" width="14" height="11" rx="3" fill="currentColor"/><path stroke-width="3" d="M8 11V7a4 4 0 0 1 8 0v4"/>',
play:'<path fill="currentColor" d="M5 4Q5 1 8 3L21 11Q23 12 21 14L8 22Q5 23 5 20Z"/>',
tick:'<path d="m4 12 5 5L20 6" stroke-width="4"/>',
close:'<path d="m6 6 12 12M6 18 18 6"/>',
star:'<path fill="currentColor" d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
help:'<circle cx="12" cy="12" r="10"/><path d="M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.1"/>',
clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'}
const icon=k=>svg('0 0 24 24','<g stroke="currentColor" fill="none" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</g>','icon')
function grad(id,colors,rad=false){
let tag=rad?'radialGradient':'linearGradient'
return '<'+tag+' id="'+id+'" '+(rad?'cx="38%" cy="24%" r="80%"':'x2="0%" y2="100%"')+'>'+colors.split(' ').map((c,i,a)=>'<stop offset="'+i/(a.length-1)+'" stop-color="#'+c+'"/>').join('')+'</'+tag+'>'
}
let seed=21
function random(){seed=(seed*16807)%2147483647;return seed/2147483647}
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
function tree(x,y,h){return '<path transform="translate('+x+' '+y+') scale('+h/100+')" d="M0 -100l-12 37 7-2-16 29 10-2-16 28 24-3V0h6v-13l24 3-16-28 10 2L5-65l7 2Z"/>'}
function temple(x,y,s,c){
return `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M-3-185L0-240L4-185"/>${many(3,i=>`<g transform="translate(0 ${-i*56}) scale(${1-i*.15} 1)"><path d="M-50 0V-43h100V0M-59 -43Q-85-43-94-60Q-55-49 0-93Q51-49 94-60Q85-43 59-43Z"/><rect x="-71" y="-8" width="142" height="6"/>${many(5,j=>'<path fill="#ffc16d" d="M'+(j*18-40)+' -34h8v18h-8z"/>')}</g>`)}</g>`
}
function landscape(){
let hills=([c,d],i)=>'<path fill="'+c+'" d="'+d+' V950H-10Z"/>'
$('#sky').innerHTML=`<div class="sun"></div>`+svg('0 0 1500 900',`
<defs>${grad('ridge','662e76 3d266b')}${grad('dark','301b56 131131')}
<g id="cloud" fill="currentColor"><path d="M0 64q55-7 76-5 12-29 46-21 22-64 75-20 11 8 10 20 52-14 67 15l115 11zM65 72h226q-190 11-226 0"/></g>
</defs>
<g color="#ff9c99" opacity=".58"><use href="#cloud" transform="translate(-60 328) scale(1.3 .8)"/><use href="#cloud" x="669" y="311"/><use href="#cloud" transform="translate(1170 234) scale(1.7 1.1)"/></g>
<g color="#ffd298" opacity=".8"><use href="#cloud" transform="translate(454 482) scale(1.1 .6)"/><use href="#cloud" transform="translate(1221 419) scale(1 .7)"/></g>
${[['#e56b85','M-10 497L212 413 356 523 537 446 686 598 802 523 832 526 913 465 1081 621 1354 389 1452 457 1510 432'],['#ac518b','M-10 370L145 481 203 574 354 524 451 564 579 545 662 616 758 575 910 668 1054 557 1160 599 1348 488 1433 519 1510 401'],['url(#ridge)','M-10 477L54 466 88 481 147 483 199 549 251 555 345 643 476 601 606 643 712 708 872 669 1080 700 1250 569 1287 506 1377 485 1510 517']].map(hills).join('')}
${temple(1367,494,.87,'#612d70')}${temple(75,478,.52,'#632e74')}
<g fill="#472264">${many(43,i=>{let x=i*36;return tree(x,750-200*Math.pow(Math.abs(x-750)/750,3),40+random()*84)})}</g>
<path fill="#321952" d="M0 559q270 132 470 132t330 65q322-20 440-87t270-106V940H0"/>
<g fill="#211442">${many(64,i=>{let x=i*24;return tree(x,840-198*Math.pow(Math.abs(x-750)/750,3),40+random()*(60+Math.abs(x-750)*.15))})}</g>
<path fill="url(#dark)" d="M0 633Q320 747 564 746T965 741Q1253 722 1500 635V910H0"/>
`).replace('<svg ','<svg preserveAspectRatio="none" ')+
many(94,i=>'<i style="left:'+random()*99+'%;top:'+random()*94+'%;--sz:'+(i%9?1+random()*3:10+random()*10)+'px;animation-delay:-'+random()*4+'s"></i>')
}
landscape()
const dragon=svg('0 0 590 540',`<defs>
${grad('skin','87ffcf 25dfb2 09b096 047283',true)}
${grad('snout','acffdc 52ebbc 0db29f')}
${grad('gold','fff8a4 ffd049 f78a15 d84a14')}
${grad('red','ff7652 ff3343 b51040')}
${grad('belly','fff9c9 ffd875 ff9b35')}
${grad('eye','513160 191333 0b0a23')}
${grad('wing','48f4c2 00a09b 155788')}
<g id="glint" fill="#fff9bc"><path d="M0-20Q2-2 14 0Q2 1 0 20Q-2 1-14 0Q-2-2 0-20"/></g>
</defs>
<g stroke="#281442" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
<g class="wing">
<path fill="url(#wing)" d="M385 309Q488 180 563 193Q524 234 553 285Q498 269 478 334Q427 303 401 353Z"/>
<path fill="none" stroke="#19c9a9" stroke-width="11" d="M400 320Q482 218 550 201M486 228Q469 259 477 317M483 235Q510 242 540 271"/>
</g>
<path fill="url(#gold)" d="M437 400l17-49 33 33 38-42 6 44"/>
<path fill="url(#skin)" d="M327 353Q461 441 517 355Q552 282 562 346Q559 454 394 463L330 443Z"/>
<path fill="url(#gold)" d="M519 360Q511 333 544 307L560 271Q612 334 550 360L546 330Z"/>
<path fill="url(#red)" d="M335 288Q415 285 439 317Q466 350 537 317L521 345 551 352Q484 392 429 350Q387 320 353 341Z"/>
<path fill="url(#skin)" d="M250 311C209 347 154 407 201 454C256 504 429 472 429 399Q429 344 357 294Z"/>
<path fill="url(#belly)" stroke="#854337" stroke-width="4" d="M244 334Q136 453 259 471Q353 481 334 388L305 338Z"/>
<path fill="none" stroke="#f59f47" stroke-width="5" d="M203 394q46 25 127-5M209 438q46 21 122-3"/>
<path fill="url(#skin)" d="M226 427C196 372 133 387 153 437Q171 487 225 469"/>
<path fill="url(#belly)" d="M155 427q-26-41 10-27l9 15q-6-36 19-16l3 13"/>
<path fill="url(#skin)" d="M415 412Q454 472 394 495C351 524 310 488 335 441Q349 416 380 437"/>
<path fill="#0b9391" stroke="none" d="M356 463Q383 441 389 470Q371 495 354 483Q345 477 356 463"/>
<path fill="url(#belly)" d="M334 449q-12-34 16-21l4 7q-2-34 20-11l4 10q20-25 18 7"/>
<path fill="url(#skin)" d="M234 347C177 392 102 375 123 331Q138 303 167 316L201 309"/>
<path fill="url(#red)" d="M169 284Q158 352 256 361Q352 368 413 312L393 275Z"/>
<path fill="none" stroke="#ff8661" stroke-width="6" d="M191 321Q270 366 363 312"/>
<path fill="url(#skin)" d="M369 345Q329 328 286 374C261 406 302 427 344 404Q368 392 378 369"/>
<path fill="none" stroke="#087e82" stroke-width="5" d="M301 382l-7 13m26-10-6 14"/>
<g transform="rotate(-8 260 219)">
<path fill="url(#gold)" d="M163 134Q117 91 142 30Q164 77 219 85L268 106Q255 41 303 18Q300 74 346 93L397 123Q410 82 465 65Q447 127 413 164"/>
<path fill="url(#skin)" d="M146 158Q102 98 48 110Q91 209 132 219M392 160Q440 123 508 147Q463 220 408 230"/>
<path fill="url(#gold)" d="M402 179Q440 156 478 160L403 211"/>
<path fill="url(#skin)" d="M102 203Q107 78 252 77Q384 68 416 176Q433 218 413 251L442 247Q426 276 390 285L404 295Q335 345 210 323Q84 319 84 247Q84 219 102 203Z"/>
<path fill="url(#gold)" d="M182 103Q193 67 227 55L210 86Q231 61 264 64L236 97"/>
<g fill="#049f97" stroke="none"><ellipse cx="371" cy="159" rx="10" ry="13"/><circle cx="392" cy="183" r="7"/><circle cx="345" cy="139" r="6"/></g>
<g fill="#fff"><ellipse cx="147" cy="192" rx="36" ry="49"/><ellipse cx="302" cy="197" rx="50" ry="60"/></g>
<g fill="url(#eye)" stroke="none"><ellipse cx="143" cy="199" rx="29" ry="42"/><ellipse cx="294" cy="204" rx="42" ry="50"/></g>
<g fill="#fff" stroke="none"><circle cx="135" cy="180" r="11"/><circle cx="155" cy="205" r="5"/><circle cx="280" cy="181" r="16"/><circle cx="311" cy="210" r="7"/><path opacity=".6" d="M121 135q27-49 61-23-33 2-61 23"/></g>
<ellipse fill="#ff8881" stroke="none" cx="360" cy="250" rx="24" ry="12"/>
<path fill="url(#snout)" stroke="#134054" stroke-width="4" d="M271 259Q261 213 193 208Q100 194 83 235Q61 280 137 305Q255 344 310 265"/>
<path fill="#501842" d="M130 257Q190 275 259 252Q215 354 130 257Z"/>
<path fill="#ff7592" stroke="none" d="M163 283Q207 262 227 286Q200 313 163 283"/>
<path fill="#fffdee" stroke-width="3" d="M143 261l13 17 6-14M217 263l13 16 11-21"/>
<path fill="none" stroke="#075965" stroke-width="9" d="M121 231l6-3m70 0 7 4"/>
</g></g><use href="#glint" x="61" y="305"/><use href="#glint" x="519" y="96"/><use href="#glint" x="460" y="469"/>`,'dragon')

// Separate the child's features from removable adventure gear.
const skins=['#ffdc62','#ffe1c1','#f7bc84','#cc8658','#955331','#633623']
const hairs=['#281e30','#683929','#a9512b','#fbc244','#ed736a','#8e65cd','#ffe099','#a57650','#d63a25','#3272ce']
const suits=['#f4463f','#119eca','#29b784','#f9ab22','#9750ed','#e4eef7','#292649','#f34994']
const irises=['#673722','#372434','#2998d9','#2b916d','#b47926','#8094ac']
const fabrics=['#ef4654','#1976db','#1fb498','#fed143','#9463df','#fff9ec','#243560','#ff77ac','#f58837','#5cbaec']
const baseAvatar={skin:2,hair:1,color:1,eyes:0,mouth:0,glasses:0,iris:0,freckles:0,hat:0,hatColor:0,shirt:1,print:0,bottom:0,pants:6,suit:0,mask:0,element:0}
const hairFront=[
 '',
 'M28 52Q18 19 47 17Q69 1 101 15L111 11L108 23Q124 34 110 58L100 44Q84 47 69 36Q52 53 36 44L33 58Z',
 'M24 89Q7 7 70 12Q131 7 116 94L104 83L99 45Q79 43 65 31Q56 42 39 48L35 83Z',
 'M28 58Q9 51 20 36Q14 20 32 19Q37 3 55 10Q70-1 84 9Q104 4 109 22Q129 23 119 39Q130 53 110 59L104 47Q93 54 83 42Q70 53 59 42Q46 54 34 46Z',
 'M29 58L18 24L39 30L36 8L57 20L78 3L85 18L108 8L102 25L121 23L111 59L98 43L84 47L70 36L44 47L36 44Z',
 'M27 58Q13 18 53 19Q71 9 92 19Q124 22 111 59L103 47Q77 48 61 34Q48 48 37 44Z',
 'M24 97Q12 56 24 32Q39 3 76 12Q128 14 116 95L103 99L102 46H82L78 38L76 46H39V95Z',
 'M27 61Q13 13 61 14Q117 4 115 56L103 45Q76 40 61 27Q53 43 35 47L32 62Z',
 'M27 60Q9 18 64 12Q122 9 114 60L103 43Q84 45 70 29Q54 45 37 44Z',
 'M22 78Q12 61 21 45Q11 19 44 14Q75 1 101 15Q124 18 119 42Q132 59 116 80L104 68L99 45Q80 48 62 32Q53 43 38 47L35 73Z',
 'M26 56Q16 14 64 14Q115 8 113 55L102 44Q82 42 70 30Q54 43 38 44Z',
 'M29 49Q19 27 38 19Q68 6 99 19Q117 24 110 53L101 41L95 44L86 39L78 43L70 37L61 43L53 38L43 44L37 40Z'
]
function backHair(hair,h){
 const pair=part=>part+'<g transform="translate(140 0) scale(-1 1)">'+part+'</g>'
 const tails={
  2:'<path d="M25 42H115L126 127Q70 148 15 127Z"/>',
  5:'<ellipse cx="70" cy="17" rx="26" ry="16"/>',
  7:'<path d="M81 22Q128-4 129 51L135 105Q112 102 105 85Q111 31 79 42Z"/><circle cx="100" cy="28" r="13" fill="#ff6689"/>',
  8:pair('<path d="M44 37Q8 15 11 67L2 89Q18 100 29 76L36 53Z"/><circle cx="28" cy="41" r="10" fill="#ffc346"/>'),
  9:pair('<path d="M47 25Q8 25 15 64Q1 77 13 91Q-1 119 19 129Q38 143 54 121L53 37Z"/>'),
  10:pair('<circle cx="30" cy="24" r="22"/>')
 }
 return '<g fill="'+h+'">'+(tails[hair]||'')+'</g>'
}
const mouthPaths=[
 '<path d="M58 81Q70 93 82 81" fill="none"/>',
 '<path d="M56 80H84Q70 101 56 80Z" fill="#fff"/>',
 '<path d="M63 84H77" fill="none"/>',
 '<path d="M60 84Q70 89 80 79" fill="none"/>',
 '<path fill="#631f38" d="M55 79Q70 82 85 79Q83 94 70 94Q57 94 55 79Z"/><path d="M61 89Q70 83 79 89Q70 96 61 89" fill="#ff8090" stroke="none"/>',
 '<ellipse cx="70" cy="85" rx="5.4" ry="6.8" fill="#763348"/>'
]
function faceFeatures(a,eyesOnly=false){
 const eyes=[53,87].map((x,i)=>{
  const closed=a.eyes===1||a.eyes===3&&i
  const iris=irises[a.iris]
  const eye=closed?'<path d="M-6 1Q0-8 6 1" fill="none" stroke-width="3.6"/>':
   `<g transform="scale(${a.eyes===2?1.18:1})"><ellipse rx="7.5" ry="8" fill="white" stroke-width="1.8"/><circle r="6.2" fill="${iris}" stroke="none"/><circle r="3.2" fill="#201831" stroke="none"/><circle cx="-2" cy="-2.6" r="2" fill="#fff" stroke="none"/></g>`
  return `<g transform="translate(${x} 63)">
   <path d="M-6 -11Q0 -14 6 -11" stroke-width="2.1" fill="none"/>
   ${eye}${a.eyes===4?'<path d="M-6 -5l-3-3M0-8v-4M6-5l3-3" stroke-width="2.2"/>':''}
   <ellipse cx="${i?5:-5}" cy="12" rx="8" ry="3.7" fill="#fc6460" opacity=".4" stroke="none"/>
   ${a.freckles?'<g fill="#803a1c" stroke="none"><circle cx="-6" cy="12" r="1.35"/><circle cy="10" r="1.5"/><circle cx="6" cy="13" r="1.45"/><circle cx="-1" cy="15" r="1.1"/></g>':''}
   </g>`
 }).join('')
 if(eyesOnly)return eyes
 const frames=['','<circle cx="53" cy="63" r="12"/><circle cx="87" cy="63" r="12"/>',
 '<rect x="40" y="52" width="25" height="22" rx="6"/><rect x="75" y="52" width="25" height="22" rx="6"/>']
 return eyes+'<g stroke-width="2.9">'+mouthPaths[a.mouth]+'</g>'+(a.glasses?`<g fill="none" stroke-width="2.7">${frames[a.glasses]}<path d="M65 62q5-4 10 0M40 60l-9-2M100 60l9-2"/></g>`:'')
}
function headwear(a){
 const c=fabrics[a.hatColor]
 const shape=[
  '',
  '<path d="M23 39Q25 6 70 6Q116 6 118 39Z"/><circle cx="70" cy="6" r="4"/><path d="M67 8Q46 11 43 35M76 8Q95 15 96 35" fill="none" stroke="#fff" opacity=".42"/><path d="M22 37Q70 30 117 37L135 46Q117 51 87 45Q52 40 22 44Z"/><path d="M66 14l4 4 6 1-4 5 1 5-7-2-5 2 1-6-4-4 6-1Z" fill="white" stroke="none"/>',
  '<circle cx="70" cy="11" r="12"/><path d="M21 39Q20 9 70 10Q121 9 119 39Z"/><rect x="16" y="31" width="108" height="16" rx="7"/><path d="M28 36v6m12-6v6m12-6v6m12-6v6m12-6v6m12-6v6m12-6v6m12-6v6" stroke="white" opacity=".5"/>',
  '<path d="M22 40Q26 9 69 9Q113 9 117 42L111 46Q102 17 70 17Q35 17 28 45Z"/><path d="M100 20Q69-2 80 29L100 24Q128 43 120 8Z"/><circle cx="99" cy="21" r="7"/>',
  '<path d="M27 32L32 9H106L115 32"/><path d="M28 25H112V37H28Z" fill="#fff"/><path d="M29 31H111L134 41Q70 49 6 41Z"/>'
 ][a.hat]
 return '<g fill="'+c+'">'+shape+'</g>'
}
function toyHead(a,personal){
 const h=hairs[a.color],s=skins[a.skin]
 return `<rect x="54" y="13" width="32" height="20" rx="5" fill="${s}"/>
 <rect x="31" y="27" width="78" height="74" rx="16" fill="${s}"/>
 <path fill="#532144" stroke="none" opacity=".15" d="M33 67Q40 96 79 94Q105 92 107 71V85Q107 100 90 100H50Q33 100 33 85Z"/>
 <path fill="none" stroke="#fff" opacity=".4" d="M37 53V43Q37 34 47 34"/>
 ${faceFeatures(a)}
 ${a.hair?`<path d="${hairFront[a.hair]}" fill="${h}"/><path stroke="white" stroke-width="4" opacity=".24" fill="none" d="M40 29Q48 22 60 22"/>`:''}
 ${personal?headwear(a):''}`
}
const shirtDesigns=[
 '',
 '<path fill="#ffdf46" stroke-width="2" d="M70 116l5 10 12 2-9 9 2 12-10-6-10 6 2-12-9-9 12-2Z"/>',
 '<path fill="#ff5c83" stroke-width="2" d="M70 148L54 132C45 119 62 112 70 124C78 112 95 119 86 132Z"/>',
 '<path d="M43 121H97M40 133H100M38 145H102" stroke="white" opacity=".88" stroke-width="6"/>',
 '<path fill="#ffda38" stroke-width="2" d="M70 116H83L73 130H83L59 151L65 136H56Z"/>',
 '<rect x="51" y="126" width="38" height="16" rx="2" fill="#fa4648" stroke-width="2"/><path d="M56 126v-5h9v5M75 126v-5h9v5" fill="#fa4648" stroke-width="2"/>',
 // Pallone da calcio
 '<g stroke-width="2"><circle cx="70" cy="133" r="18" fill="#fff"/><path d="M70 126l7 5-3 8h-8l-3-8Zm-6-10 6 4 6-4-6-1Zm-12 15 6-3 1-7-5 5Zm36 0-6-3-1-7 5 5Zm-30 15 1-6 6 4v6Zm24 0-1-6-6 4v6Z" fill="#24213b"/><path d="M70 119v7m-13 2 7 3m19-3-7 3m-10 7-4 5m12-5 4 5" fill="none"/></g>',
 // Pallone da basket
 '<g stroke-width="2.1" transform="rotate(-26 70 133)"><circle cx="70" cy="133" r="18" fill="#ff892f"/><path d="M52 133h36m-18-18v36m-13-30q14 12 0 24m26-24q-14 12 0 24" fill="none"/></g>',
 // Unicorno
 '<g stroke-width="1.8"><path fill="#f369b6" d="M68 123Q84 112 89 129L85 128Q94 137 88 146L84 141 82 150H69Z"/><path fill="#bd80ff" d="M76 124Q85 127 85 143L81 138 79 149H71Z"/><path fill="#ffe152" d="M65 129L54 114 71 123Z"/><path fill="white" d="M77 149H57Q68 145 68 139L60 141Q49 142 51 133L64 122 73 121 77 115Q81 120 78 125Q84 134 77 149Z"/><path d="M53 132Q59 132 61 140" stroke="#fd86ab" fill="none" stroke-width="3"/><circle fill="#281835" cx="68" cy="130" r="2"/><path d="M64 124Q73 112 77 125Z" fill="#6fe5f5"/></g>',
 // Arcobaleno
 '<path d="M53 140a17 17 0 0 1 34 0" fill="none" stroke-width="13"/><path d="M50 140a20 20 0 0 1 40 0" stroke="#ff5981" stroke-width="4" fill="none"/><path d="M54 140a16 16 0 0 1 32 0" stroke="#ffdd42" stroke-width="4" fill="none"/><path d="M57 140a13 13 0 0 1 26 0" stroke="#4fe7ef" stroke-width="3" fill="none"/><path fill="white" stroke-width="1.8" d="M47 147Q40 142 47 139Q50 132 56 139Q65 142 58 147ZM82 147Q75 142 83 139Q87 132 93 139Q100 142 93 147Z"/>',
 // Farfalla
 '<g stroke-width="2"><path d="M70 132Q45 107 49 127Q49 134 57 135Q47 141 55 147Q63 153 70 138Q77 153 85 147Q93 141 83 135Q91 134 91 127Q95 107 70 132Z" fill="#f883dd"/><path d="M64 119L70 130L76 119" fill="none"/><rect x="68" y="128" width="4" height="15" rx="2" fill="#ffda3a"/><path d="M56 126l4 2m24-2-4 2m-21 14h1m20 0h1" stroke="#fff" stroke-width="5"/></g>',
 // Fiore
 '<g stroke-width="2"><path d="M63 124C63 111 77 111 77 124C90 117 96 134 82 136C94 148 76 156 70 143C64 156 46 148 58 136C44 134 50 117 63 124Z" fill="#fff2f8"/><circle cx="70" cy="133" r="7" fill="#ffd52e"/></g>'
]
function everydayBottom(type,color){
 const shapes=[
  '<path d="M35 158H105V195H73L70 171 67 195H35Z"/><path d="M38 189h26m12 0h26" stroke="#fff" opacity=".45"/>',
  '<path d="M34 158H106L109 182H74L70 170 66 182H31Z"/><path d="M39 162l-2 16m64-16 2 16M33 178h32m10 0h32" stroke="#fff" opacity=".74" stroke-width="2.4"/>',
  '<path d="M37 158H103L118 187Q70 192 22 187Z"/><path d="M54 164L48 183M86 164L92 183" stroke="white" opacity=".55"/>'
 ]
 return '<g fill="'+color+'">'+shapes[type]+'</g>'
}
function toyBody(a,mode){
 const personal=!mode,skin=skins[a.skin],gear=personal?a:outfit(a,mode)
 const t=personal?fabrics[a.shirt]:suits[gear.suit],e=colors[gear.element]
 const lower=personal?fabrics[a.pants]:t
 const arm=`<path fill="${personal?skin:t}" d="M47 103Q25 99 23 113L10 146L33 154L51 122Z"/>
 ${personal?`<path fill="${t}" d="M47 103Q26 97 21 114L15 128L38 137L51 115Z"/><path d="M19 124L39 132" stroke="white" opacity=".48"/>`:'<path fill="#302842" d="M12 136l24 8-3 10-24-9Z"/>'}
 <path fill="${skin}" d="M7 176C-9 145 38 139 33 170L24 167Q19 151 15 170Z"/>`
 const leg=`<rect x="36" y="156" width="32" height="52" rx="3" fill="${personal?skin:lower}"/>
 <path fill="${personal?'#fff9ec':'#36294b'}" d="M36 193H68V215H33V204L36 201Z"/>
 <path stroke="${personal?t:'#fff'}" stroke-width="3" d="M41 200H56M37 209H65"/>`
 const daily=`<path d="M53 102Q70 124 87 102" fill="${skin}"/><path d="M48 103Q70 132 92 103" fill="none" stroke-width="3" stroke="#fff" opacity=".66"/>
 ${shirtDesigns[a.print]}
 <path d="M35 154H104" stroke="white" opacity=".38"/>
 ${everydayBottom(a.bottom,lower)}`
 const wrap=`<path fill="#211840" opacity=".45" d="M40 104l30 36 31-31-5-8-26 22-18-22"/>
 <path stroke="#ffe483" fill="none" d="M91 102L58 141M52 105L70 125"/>
 <rect fill="#292443" x="31" y="147" width="78" height="16" rx="3"/>
 <path fill="${e}" stroke="#ffe185" d="M70 143l11 11-11 11-11-11Z"/>`
 const uniforms={
  city:'<path fill="#ffb629" d="M45 101H57V147H39ZM95 101H83V147H101Z"/><path d="M39 130H101" stroke="#f8ffff" stroke-width="7"/>',
  friends:'<path fill="#915cd8" d="M45 101H54V120H86V101H95L103 160H37Z"/><path d="M48 108h2M90 108h2" stroke="#ffee99" stroke-width="6"/>',
  'harry-potter':'<path d="M50 101H90L70 150Z" fill="#fff"/><path d="M37 150H103" stroke="#f3c051"/>'
 }
 return `${arm+leg}<g transform="translate(140 0) scale(-1 1)">${arm+leg}</g>
 <path fill="${t}" d="M44 100H96L108 161H32Z"/><path fill="#25153d" opacity=".1" stroke="none" d="M91 103L103 158H34L36 150H94Z"/>
 ${personal?daily:uniforms[mode]||wrap}`
}
function toy(avatar,mode='',crop=''){
 const a={...baseAvatar,...avatar}
 const boxes={head:'-1 -5 142 114',eyes:'32 47 76 32',mouth:'46 73 48 25',shirt:'36 102 68 58'}
 let art=''
 if(!crop)art+='<ellipse cx="70" cy="216" rx="55" ry="7" fill="#143a6d" opacity=".19"/>'
 if(!crop||crop==='head')art+=backHair(a.hair,hairs[a.color])
 if(!crop||crop==='shirt')art+=toyBody(a,mode)
 if(crop==='mouth')art+='<g stroke-width="2.9">'+mouthPaths[a.mouth]+'</g>'
 else if(crop==='eyes')art+=faceFeatures(a,true)
 else if(crop!=='shirt')art+=toyHead(a,!mode)
 if(!crop&&mode){
  if(mode==='ninja'||mode==='ninjago')art+='<path d="M37 97l-24-5 8 12-10 9 30-7M29 96Q70 107 111 96L104 108Q70 121 36 108Z" fill="'+suits[outfit(a,mode).suit]+'"/>'
  art+=extras[mode]||''
 }
 return svg(boxes[crop]||'-2 -5 144 232','<g stroke="#281835" stroke-width="3.1" stroke-linejoin="round" stroke-linecap="round">'+art+'</g>','toy '+(mode?'uniform':'personal'))
}
const monuments={
gate:'<path fill="#db435a" d="M24 89V21H36V89ZM84 89V21H96V89Z"/><path fill="#fdaa3f" d="M11 41H109V49H11Z"/><path fill="#444177" d="M5 10Q60 28 115 10L104 29Q60 39 16 29Z"/>',
tower:'<path fill="#968bd5" d="M23 90L29 37H91L97 90Z"/><path fill="#7460af" d="M17 13H31V24H47V13H73V24H89V13H103V40H17Z"/><path fill="#ffcb5c" d="M50 90V65a10 10 0 0 1 20 0V90Z"/>',
bridge:'<path fill="#51d7d4" d="M4 75q14-6 28 0t28 0 28 0 28 0v12H4Z"/><path fill="#fa664e" d="M4 65Q60-22 116 65V79H104Q60 8 16 79H4Z"/><path d="M15 49V22M105 49V22M60 26V9" />',
cave:'<path fill="#9283bb" d="M3 90L13 43L46 13L76 9L111 48L117 90Z"/><path fill="#3c2959" d="M30 90V72Q60 3 90 72V90Z"/><path fill="#61ede3" d="M79 89L70 67L77 54L92 65L86 89Z"/>',
map:'<path fill="#ffe696" d="M7 25l35-13 36 13 35-13v62L78 87 42 74 7 87Z"/><path stroke-dasharray="4 9" stroke-linecap="round" fill="none" d="M18 60Q36 22 60 54T96 33"/><path stroke="#da263d" d="M84 25L98 39M98 25L84 39"/>',
star:'<path fill="#ffc437" d="M60 4L78 32L110 40L87 62L90 95L60 79L30 95L33 62L10 40L42 32Z"/>',
key:'<path fill="#fbc938" fill-rule="evenodd" d="M50 60a28 28 0 1 1 15-16H112V70H99V58H87V67H75V59ZM25 50a10 10 0 1 0 20 0a10 10 0 1 0-20 0Z"/>',
shapes:'<path fill="#45ced7" d="M1 40h36v36H1Z"/><path fill="#ffab61" d="M47 25h28v51H47Z"/><path fill="#f77073" d="M81 76l18-40 19 40Z"/>'}
function art(k){
 if(emblems[k])return badge(k)
 if(!k)return ''
 if(k==='dragon')return dragon
 if(monuments[k])return svg('0 0 120 102','<g stroke="#352452" stroke-width="4" stroke-linejoin="round">'+monuments[k]+'</g>','art')
 if(k==='bricks')k='rbvg'
 if(/^[rbvg]+$/.test(k))return '<div class="bricks">'+[...k].map(c=>'<i style="--c:'+chips[c][0]+'"></i>').join('')+'</div>'
 return '<div class="expression">'+k+'</div>'
}
const chips={R:['#eb4052','rosso'],B:['#357ae9','blu'],G:['#ffc72d','giallo'],V:['#22b580','verde']}
for(let k of Object.keys(chips))chips[k.toLowerCase()]=chips[k]
