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
const hairs=['#281e30','#683929','#a9512b','#fbc244','#ed736a','#8e65cd']
const suits=['#f4463f','#119eca','#29b784','#f9ab22','#9750ed','#e4eef7','#292649','#f34994']
const haircuts=['','M34 59Q20 9 68 19Q118 7 110 63L99 45L72 51L82 39Q63 53 40 48Z','M21 88Q15 6 72 14Q131 10 119 98L104 89L100 46Q66 39 61 34Q45 57 34 56L33 89Z','M28 52Q10 43 23 30Q17 11 42 13Q49 0 64 10Q83 -3 91 12Q118 4 114 28Q132 42 111 53Q98 48 90 40Q74 55 60 41Q44 54 28 52','M28 58L21 23L37 29L36 8L57 20L78 3L85 18L108 8L102 25L121 23L111 59L96 42L88 49L69 38L37 48Z','M33 59C10 22 48 15 53 21C46 0 99 -5 89 21Q123 23 106 60L98 44L71 38L38 44Z']
function toy(a,mode='ninja'){
 const {skin,hair,color,eyes,mouth,glasses}=a,gear=outfit(a,mode)
 const s=skins[skin],t=suits[gear.suit],e=colors[gear.element],h=hairs[color]
 const arm=`<path fill="${t}" d="M47 103Q25 99 23 113L10 146L33 154L51 122Z"/><path fill="#302842" d="M12 136l24 8-3 10-24-9Z"/><path fill="${s}" d="M7 176C-9 145 38 139 33 170L24 167Q19 151 15 170Z"/>`
 const leg=`<rect x="36" y="156" width="32" height="52" rx="3" fill="${t}"/><path fill="#36294b" d="M36 190H68V215H34V204L36 199Z"/><path stroke="#ffffff" opacity=".45" d="M41 204H61"/>`
 return svg('0 -2 140 229',`<ellipse cx="70" cy="216" rx="55" ry="7" fill="#260d4a" opacity=".24"/>
 <g stroke="#281835" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round">
 ${arm+leg}<g transform="translate(140) scale(-1 1)">${arm+leg}</g>
 <path fill="${t}" d="M44 100H96L108 161H32Z"/><path fill="#211840" opacity=".45" d="M40 104l30 36 31-31-5-8-26 22-18-22"/>
 <path stroke="#ffe483" fill="none" d="M91 102L58 141M52 105L70 125"/>
 <rect fill="#292443" x="31" y="147" width="78" height="16" rx="3"/>
 <path fill="${e}" stroke="#ffe185" d="M70 143l11 11-11 11-11-11Z"/>
 <path fill="${t}" d="M45 95l-26 6-14-23 23 5 11-7z"/>
 <rect x="54" y="13" width="32" height="20" rx="5" fill="${s}"/>
 <rect x="31" y="27" width="78" height="74" rx="16" fill="${s}"/>
 <path fill="#532144" stroke="none" opacity=".17" d="M33 67Q40 96 79 90Q105 90 107 71V85Q107 100 90 100H50Q33 100 33 85Z"/>
 <path fill="none" stroke="#fff" opacity=".4" d="M37 53V43Q37 34 47 34"/>
 ${[54,86].map((x,i)=>`<g transform="translate(${x} 65)">
 ${eyes===1||eyes===3&&i?'<path d="M-5 1Q0-7 5 1" fill="none"/>':`<ellipse rx="3.5" ry="${eyes===2?6:4.7}" fill="#241628"/><circle cx="1" cy="-2" r="1.7" fill="white" stroke="none"/>`}
 <ellipse rx="6" ry="3" cy="10" fill="#e44d57" opacity=".43" stroke="none"/></g>`).join('')}
 <path fill="${mouth===1?'#fff':'none'}" d="${['M59 81Q70 92 81 81','M58 80H82Q70 99 58 80','M63 84h14','M62 84Q70 88 77 80'][mouth]}"/>
 ${gear.mask===2?`<path fill="${t}" d="M27 81Q10 14 69 14Q130 12 113 81L104 79L102 54Q70 47 38 54L36 80Z"/><path stroke="#ffdc76" d="M31 39Q64 31 107 39"/>`:`<path d="${haircuts[hair]}" fill="${h}"/>`}
 ${glasses?'<g fill="none"><circle cx="53" cy="64" r="12"/><circle cx="87" cy="64" r="12"/><path d="M65 64h10M41 63H33M99 63h7"/></g>':''}
 <path d="M28 ${gear.mask?77:96}Q70 ${gear.mask?71:101} 112 ${gear.mask?77:96}L107 103Q70 118 33 103Z" fill="${t}"/>
 <path d="M38 99L69 104L99 96" stroke="#fff" opacity=".4" fill="none"/>
 ${extras[mode]||''}</g>`,'toy')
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
