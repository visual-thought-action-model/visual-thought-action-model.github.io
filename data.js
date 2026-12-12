/* Update these verified release URLs when the paper and code are public. */
window.VTA_RESOURCES = { paper: null, code: null };
window.VTA_DATA = {
  showcases: {
    grasps:{video:'instruction-grasps',kind:'ROBODOJO / INSTRUCTION-CONDITIONED GRASPS',title:'One basket, four instructed grasps.',description:'Changing the instruction changes the acting arm, the grasp point, or the coordination between both arms.',count:'4 grasp variants'},
    tasks:{video:'instruction-tasks',kind:'REAL ROBOT / DIVERSE MANIPULATION',title:'A broad repertoire of instructed behaviors.',description:'A sixteen-case gallery shows diverse object interactions and manipulation tasks executed by the real robot.',count:'16 examples'},
    placement:{video:'instruction-grasp-placement',kind:'REAL ROBOT / FINE-GRAINED INSTRUCTION FOLLOWING',title:'The same object, different ways to interact.',description:'Instructions specify the arm, grasp, motion, and placement, producing distinct behaviors around the same class of objects.',count:'8 examples'}
  },
  tasks: [
    {id:'track',name:'Obstacle',short:'Follow a specified route',video:'track-front',score:95,title:'Route-conditioned reaching',description:'Reach and grasp the target beyond the obstacle, following the instructed route around its front or over its top.'},
    {id:'cube',name:'Cube2Cup',short:'Select the instructed pairing',video:'cube-to-cup',score:90,title:'Resolve the object and destination',description:'Place the specified cube into the cup named in the instruction. The requested pairing determines the action.'},
    {id:'cover',name:'Cover Cube',short:'Understand a spatial relation',video:'cover-cube',score:60,title:'Cover, rather than contain',description:'Invert the cup over the specified cube, realizing the instructed covering relation.'},
    {id:'basket',name:'Cup2Basket',short:'Choose the right compartment',video:'cup-to-basket',score:65,title:'Ground the destination precisely',description:'Move the specified cup into the instructed compartment of the basket.'},
    {id:'pnp',name:'General PnP',short:'Manipulate diverse objects',video:'general-pnp',score:95,title:'Follow intent among varied objects',description:'Select the object named in the instruction and place it in the specified container.'}
  ],
  icl:{
    comic:{reference:'comic-reference',execution:'comic-execution',image:true,label:'ILLUSTRATED IMAGE PROMPT',title:'A sequence of illustrations becomes a robot action.',description:'A four-panel image specifies placing a cube in a cup. The visual reference communicates the interaction without a robot demonstration.'},
    pour:{reference:'pour-reference',execution:'pour-execution',label:'ANIMATED REFERENCE',title:'A new appearance. The same pouring intent.',description:'An animated character provides the behavioral reference; the robot realizes the pouring interaction in its own scene.'},
    fox:{reference:'fox-reference',execution:'fox-execution',label:'ANIMATED REFERENCE',title:'A spatial relation, transferred across agents.',description:'A fox covering a block with a cup specifies the containment relation that the robot reproduces.'},
    dog:{reference:'dog-reference',execution:'dog-execution',label:'ANIMATED REFERENCE',title:'The reference communicates an order of actions.',description:'A dog placing fruit provides a temporal reference for the robot’s fruit-placement behavior.'},
    pickup:{reference:'pickup-reference',execution:'pickup-execution',label:'HUMAN VIDEO REFERENCE',title:'A human reference specifies what to pick up.',description:'The demonstrator selects the figurine; VTA translates the reference into a pickup action in RoboDojo.'}
  },
  priors:[
    {name:'BAGEL',if:[0,2,0,4,0,0,0,0],success:[0,0,0,3,0,0,0,0]},
    {name:'BAGEL + embodied PT',if:[0,12,3,25,3,0,0,0],success:[0,3,0,5,0,0,0,0]},
    {name:'MiniMax H3',if:[100,97,100,93,96,87,32,100],success:[23,6,0,27,0,0,0,0],ours:true}
  ],
  benchmarks:{
    real:{
      eyebrow:'FIVE UNSEEN REAL-WORLD TASKS',score:'81',title:'Comparable success, faster execution.',
      description:'VTA reaches 81% mean success in about 25 seconds per task. Astra direct control reaches 84% in about 15 minutes. π₀.₅ and Fast-WAM reach 14% and 4%, respectively.',
      protocol:'Astra: 5 trials per task · Other methods: 20 trials per task · 5 held-out tasks',
      tasks:['Cube2Cup','Cover Cube','Cup2Basket','General PnP','Obstacle'],
      rows:[
        {name:'VTA (ours)',scores:[90,60,65,95,95],average:81,ours:true,completionSeconds:25},
        {name:'Astra (direct control)',scores:[100,100,60,100,60],average:84,completionSeconds:900},
        {name:'π₀.₅',scores:[35,0,20,15,0],average:14,completionSeconds:15},
        {name:'Fast-WAM',scores:[5,0,10,5,0],average:4,completionSeconds:25}
      ]
    },
    dojo:{
      eyebrow:'ROBODOJO-OPEN / EIGHT TASK FAMILIES',score:'31.5',title:'From open instructions to completed tasks.',
      description:'VTA reaches 31.5% mean task success with zero additional embodied pretraining. Before reinforcement learning, it reaches 7%.',
      protocol:'100 episodes per task for VTA · 8-task mean · Task completion metric',
      tasks:['Align Blocks','Solve Equation','Stack Blocks','General Pickup','Classify Objects','Conveyor','Store Tools','Pour'],
      rows:[
        {name:'VTA after RL',scores:[67,54,23,77,31,0,0,0],average:31.5,ours:true,pretraining:{hours:0}},
        {name:'InternW0-Δ',scores:[0,0,18.67,62.67,0,0,0,0],average:10.17,pretraining:{hours:20000,qualifier:'>'}},
        {name:'VTA before RL',scores:[23,6,0,27,0,0,0,0],average:7,beforeRL:true,pretraining:{hours:0}},
        {name:'MolmoAct2',scores:[0,0,0,35.33,0,0,0,0],average:4.42,pretraining:{hours:900,qualifier:'>'}},
        {name:'Xiaomi-Robotics-1',scores:[0,0,0,28,.67,0,0,0],average:3.58,pretraining:{hours:100000,qualifier:'>'}},
        {name:'π₀.₅',scores:[0,0,0,12,0,1.33,0,0],average:1.67,pretraining:{hours:10000,qualifier:'>'}},
        {name:'OpenWAM-α',scores:[0,0,0,8.67,0,0,0,0],average:1.08,pretraining:{hours:6400,qualifier:'≈'}},
        {name:'GigaWorld-Policy-0',scores:[0,0,0,4,0,0,0,0],average:.5,pretraining:{hours:10000,qualifier:'≈'}},
        {name:'π₀',scores:[0,0,0,2,0,0,0,0],average:.25,pretraining:{hours:10000,qualifier:'>'}}
      ]
    },
    twin:{eyebrow:'ROBOTWIN 2.0 / CLEAN-ONLY TRAINING',score:'83.8',title:'Generalization under visual variation.',description:'VTA reaches 83.8% success in randomized scenes, with a 2.56-point drop from clean evaluation. Planning and feedback control handle complementary parts of the transfer.',protocol:'50 tasks · 100 trials per task and setting for VTA · C2R shown by default',tasks:['Clean → random','Clean → clean'],rows:[{name:'VTA (ours)',scores:[83.8,86.36],average:83.8,ours:true},{name:'Qwen-RobotManip-Context',scores:[69.4,84.7],average:69.4},{name:'ME-Dex-1.0',scores:[68.12,89.58],average:68.12},{name:'InternW0',scores:[68,83.2],average:68},{name:'GigaBrain-0.7',scores:[67.92,66.8],average:67.92},{name:'PatchWAM',scores:[66.72,91.56],average:66.72},{name:'π₀.₅',scores:[46,70.7],average:46}]}
  }
};

window.VTA_GALLERY = [
  { id: 'route-over', title: 'Reach over the obstacle', category: 'robot' },
  { id: 'synth-toast', title: 'Insert toast into a slot', category: 'generated' },
  { id: 'pour-execution', title: 'Pour from an animated reference', category: 'reference' },
  { id: 'route-around', title: 'Reach around the obstacle', category: 'robot' },
  { id: 'synth-cup', title: 'Place a cup in a basket', category: 'generated' },
  { id: 'dog-execution', title: 'Follow the order of a fruit-placement demo', category: 'reference' },
  { id: 'cover-cube', title: 'Cover the cube', category: 'robot' },
  { id: 'synth-apple', title: 'Place an apple in a large bowl', category: 'generated' },
  { id: 'fox-execution', title: 'Follow a spatial reference', category: 'reference' },
  { id: 'cube-to-cup', title: 'Place a cube in a cup', category: 'robot' },
  { id: 'synth-plate', title: 'Move a box onto a plate', category: 'generated' },
  { id: 'comic-execution', title: 'Manipulate from an illustrated prompt', category: 'reference' },
  { id: 'cup-to-basket', title: 'Place a cup in a basket on the real robot', category: 'robot' },
  { id: 'synth-toast-alt', title: 'Insert toast from a different starting pose', category: 'generated' },
  { id: 'pickup-execution', title: 'Follow a human pickup demonstration', category: 'reference' },
  { id: 'general-pnp', title: 'Pick and place from an instruction', category: 'robot' },
  { id: 'synth-fruit-plate', title: 'Move fruit onto a plate', category: 'generated' },
  { id: 'synth-apple-basket', title: 'Move an apple into a basket', category: 'generated' },
  { id: 'synth-apple-small-bowl', title: 'Place an apple in a small bowl', category: 'generated' }
];

window.VTA_GENERATED_GALLERY = [
  {id:'pack-bottles', title:'Pack two bottles', scene:'Real robot scene'},
  {id:'conveyor-pick', title:'Pick from a conveyor', scene:'RoboDojo'},
  {id:'sort-fruit', title:'Sort fruit with both arms', scene:'Real robot scene'},
  {id:'hang-mugs', title:'Hang a mug', scene:'RoboDojo'},
  {id:'pour-by-language', title:'Pour from the selected bottle', scene:'RoboDojo'},
  {id:'toast-insertion', title:'Insert bread into a toaster', scene:'Real robot scene'},
  {id:'play-xylophone', title:'Play a xylophone', scene:'RoboDojo'},
  {id:'sideways-cup', title:'Place a cup on its side', scene:'Real robot scene'},
  {id:'sort-drinkware', title:'Place a glass and a mug', scene:'Real robot scene'},
  {id:'align-blocks', title:'Align the blocks', scene:'RoboDojo'},
  {id:'pass-hanger', title:'Pass a hanger between grippers', scene:'Real robot scene'},
  {id:'push-t', title:'Push a T-shaped block', scene:'RoboDojo'},
  {id:'sort-objects', title:'Sort an object by instruction', scene:'RoboDojo'},
  {id:'pick-scissors', title:'Put scissors into a woven tray', scene:'Real robot scene'},
  {id:'fold-clothes', title:'Fold a garment with both arms', scene:'RoboDojo'},
  {id:'plate-bowl', title:'Place a bowl onto a plate', scene:'Real robot scene'}
];

// Canonical published locations for shared video, poster, and figure IDs.
window.VTA_MEDIA_GROUPS = {
  "sphere": window.VTA_GENERATED_GALLERY.map(({id}) => id),
  "hero/legacy":["hero-instruction-following", "hero-multimodal-icl", "hero-synthetic-data"],
  "hero":["hero-deep-space", "imagine-the-world"],
  "brand":["seed-logo", "seed-mark"],
  "demos/instruction":["instruction-grasps", "instruction-grasp-placement", "instruction-tasks", "grasp-bimanual", "grasp-left-low", "grasp-right-rim", "grasp-right-side"],
  "demos/in-context":["comic-execution", "comic-reference", "dog-execution", "dog-reference", "fox-execution", "fox-reference", "pickup-execution", "pickup-reference", "pour-execution", "pour-reference"],
  "results/real-robot":["cover-cube", "cube-to-cup", "cup-to-basket", "general-pnp", "route-around", "route-over", "track-above", "track-front", "transfer"],
  "results/video-priors":["backbone_transfer", "plan-blurry", "plan-correct", "plan-wrong"],
  "learning/reward":["rl-execution", "rl-execution-multiview", "rl-plan"],
  "learning/synthesis":["synth-apple-basket", "synth-apple-small-bowl", "synth-apple", "synth-cup", "synth-fruit-plate", "synth-plate", "synth-toast-alt", "synth-toast", "data_engine"],
  "method/architecture":["pipeline"],
  "method/reward-reference":["obs-ego", "obs-left", "obs-right", "plan-frame-1", "plan-frame-2", "plan-frame-3"],
  "research":["teaser"]
};

// Image-space samples: [time, gripper-base X, gripper-base Y, heading°, opening, scale?, opacity?].
// Coordinates are measured on the 240 × 135 preview. These tracks illustrate the end-effector motion.
window.VTA_SYNTH_GRIPPERS = {
  'synth-toast': {
    left: [
      [0,45,45,-20,1],[.5,36,46,-22,1],[1,28,64,-13,1],[1.5,21,86,-19,1],
      [2,29,94,-27,1],[2.5,36,93,-28,.96],[3,41,92,-27,.91],[3.5,45,94,-32,.69],
      [4,43,89,-35,.32],[4.5,47,90,-33,.22],[5,52,90,-33,.2],[5.5,45,88,-42,.2],
      [6,35,73,-38,.2,1.06],[6.5,60,51,-26,.2,1.08],[7,77,29,-12,.2,1.05],
      [7.5,90,22,-2,.2],[8,104,19,1,.2],[8.5,105,21,4,.2],[9,105,26,5,.22],
      [9.5,105,31,5,.26],[10,101,37,12,.6],[10.3,90,33,10,1],[10.67,80,31,9,1]
    ],
    right: [[0,202,45,198,1],[5,202,45,198,1],[10.67,202,46,198,1]]
  },
  'synth-toast-alt': {
    left: [
      [0,30,44,-26,1],[.5,28,49,-23,1],[1,27,61,-23,1],[1.5,24,69,-20,1],
      [2,27,76,-22,1],[2.5,29,80,-21,.95],[3,36,78,-16,.86],[3.5,40,79,-21,.43],
      [4,46,79,-15,.22],[4.5,34,67,7,.22],[4.75,32,41,10,.22],[5,44,20,8,.22],
      [5.5,64,15,5,.22],[6,74,7,7,.22],[6.5,85,7,12,.22],[7,96,11,17,.22],
      [7.5,99,16,19,.22],[8,104,22,27,.22],[8.5,107,25,21,.22],[9,111,28,12,.29],
      [9.5,72,33,21,.76],[10,38,41,-1,.97],[10.67,35,40,-13,1]
    ],
    right: [[0,196,45,198,1],[3,196,44,198,1],[6,199,44,192,1],[8,204,45,188,1],[10.67,207,45,194,1]]
  },
  'synth-plate': {
    left: [
      [0,30,41,-14,1],[.5,30,42,-10,1],[1,31,44,-9,1],[1.5,29,51,-7,1],
      [2,22,61,-9,1],[2.5,19,67,-6,.83],[3,25,69,-11,.57],[3.5,31,67,-12,.29],
      [4,33,60,-17,.22],[4.5,61,53,-15,.22],[5,84,57,-11,.22],[5.5,90,54,-6,.22],
      [6,94,54,-4,.22],[6.5,93,55,-3,.22],[7,95,58,1,.22],[7.5,98,63,2,.26],
      [8,100,68,4,.41],[8.5,89,64,0,.71],[8.75,69,56,-10,.94],[9,56,53,-8,1],
      [9.5,52,50,-11,1],[10,48,49,-10,1],[10.67,41,49,-9,1]
    ],
    right: [[0,201,52,200,1],[2,194,50,194,1],[4,201,52,205,1],[5.5,205,54,203,1],[7,208,62,192,1],[8.5,207,66,198,1],[10.67,202,63,200,1]]
  },
  'synth-cup': {
    left: [[0,36,49,-12,1],[6,36,49,-12,1],[10.67,36,49,-12,1]],
    right: [
      [0,198,47,208,1],[.5,192,54,202,1],[1,183,55,195,1],[1.5,179,55,193,1],
      [2,177,55,190,1],[2.5,169,54,187,1],[3,163,55,187,.92],[3.5,160,54,189,.5],
      [4,157,54,188,.28],[4.5,160,52,186,.25],[5,164,50,181,.25],[5.5,174,45,179,.25],
      [6,184,45,178,.25],[6.5,188,57,170,.25],[7,189,65,166,.25],[7.5,194,72,162,.25],
      [8,199,78,164,.25],[8.5,197,80,166,.25],[9,195,77,164,.28],[9.5,197,76,168,.53],
      [10,198,75,170,.87],[10.5,204,53,178,1],[10.67,206,46,178,1]
    ]
  },
  'synth-fruit-plate': {
    left: [
      [0,39,49,-16,1],[.5,37,51,-15,1],[1,36,54,-3,1],[1.5,41,69,11,1],
      [2,46,83,24,1],[2.5,51,80,31,.95],[3,61,79,48,.73],[3.5,65,82,55,.39],
      [4,69,85,60,.31],[4.5,69,86,61,.29],[5,69,86,61,.29],[5.5,60,83,58,.29],
      [6,51,79,57,.29],[6.5,47,67,55,.29],[7,41,52,53,.29],[7.5,49,52,57,.29],
      [8,54,57,55,.29],[8.5,57,59,49,.32],[9,56,62,41,.5],[9.5,52,63,44,.72],
      [10,50,59,41,.98],[10.5,42,44,30,1],[10.67,40,40,22,1]
    ],
    right: [[0,190,47,207,1],[5,190,47,206,1],[10.67,190,48,206,1]]
  },
  'synth-apple-basket': {
    left: [[0,39,44,-20,1],[10.67,39,44,-19,1]],
    right: [
      [0,191,46,207,1],[.5,186,53,198,1],[1,179,58,188,1],[1.5,171,65,181,1],
      [2,161,71,176,1],[2.5,153,78,171,.93],[3,146,84,163,.64],[3.5,147,87,161,.26],
      [4,149,89,163,.24],[4.5,152,86,171,.24],[5,152,80,184,.24],[5.5,159,71,192,.24],
      [6,165,63,203,.24],[6.5,177,55,199,.24],[7,187,46,189,.24],[7.5,189,48,181,.24],
      [8,190,50,175,.24],[8.5,191,58,186,.25],[9,194,63,198,.38],[9.5,193,63,197,.65],
      [10,194,65,196,.89],[10.5,199,51,187,1],[10.67,200,45,185,1]
    ]
  },
  'synth-apple': {
    left: [
      [0,23,51,-14,1],[.5,14,52,-7,1],[1,10,52,-14,1],[1.5,8,39,-20,1],[2,1,57,0,1],
      [2.25,-4,63,6,1,1,0],[3.35,-5,85,20,1,1,0],[3.6,1,95,17,1,1,.85],
      [4,13,100,10,.72],[4.5,19,96,8,.39],[5,27,98,12,.25],[5.5,28,88,17,.25],
      [6,28,75,14,.25],[6.5,37,63,16,.25],[7,47,49,13,.25],[7.5,69,40,7,.25],
      [8,91,29,4,.25],[8.5,101,28,17,.25],[9,112,29,22,.26],[9.5,112,32,33,.38],
      [10,113,37,30,.74],[10.5,113,32,27,.98],[10.67,112,30,26,1]
    ],
    right: [[0,194,51,204,1],[10.67,194,51,205,1]]
  },
  'synth-apple-small-bowl': {
    left: [
      [0,34,48,-16,1],[.5,55,48,-11,1],[1,73,52,-2,1],[1.5,91,59,8,1],
      [2,110,68,15,1],[2.5,118,75,27,1],[3,125,80,35,1],[3.5,130,89,27,.87],
      [4,137,96,11,.27],[4.5,136,87,13,.25],[5,135,81,19,.25],[5.5,111,59,14,.25],
      [6,89,40,-2,.25],[6.5,92,41,-6,.25],[7,93,43,-7,.25],[7.5,97,49,-8,.25],
      [8,101,57,-2,.25],[8.5,105,60,0,.34],[9,104,63,2,.65],[9.3,96,59,-1,.9],
      [9.5,72,51,-10,1],[10,36,44,-8,1],[10.67,35,41,-9,1]
    ],
    right: [[0,194,51,202,1],[10.67,194,51,202,1]]
  }
};
