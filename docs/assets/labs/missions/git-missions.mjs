import { createInitialState, currentCommitId, isAncestor } from "../engine/git-engine.mjs";

const commit = (id, message, parents, files = {}, timestamp = 0) => ({ id, message, parents, files, timestamp });

export const missions = [
  {
    id: "basics",
    title: "Reto 1 · Primer commit",
    description: "Prepara el cambio del README y crea un commit nuevo sobre main.",
    objective: "Deja un commit nuevo como punta de main, con el cambio del archivo guardado en el historial.",
    objectives: [
      { id: "new-commit", label: "Hay un commit nuevo cuyo padre es el commit inicial de main." },
      { id: "main-tip", label: "main apunta al nuevo commit." },
      { id: "clean-tree", label: "El área de preparación y el árbol de trabajo están limpios." },
    ],
    setupState: () => createInitialState({
      commits: [commit("c1", "inicio del proyecto", [], { "README.md": "DevOps Roadmap" })],
      branches: { main: "c1" },
      head: { type: "branch", ref: "main" },
      workingTree: { "README.md": "DevOps Roadmap\nPrimer cambio" },
    }),
    validate(state) {
      const newCommit = Object.values(state.commits).find((item) => item.parents.includes("c1"));
      const passed = [
        Boolean(newCommit),
        Boolean(newCommit && state.branches.main === newCommit.id),
        Boolean(newCommit && Object.keys(state.stagingArea).length === 0 && Object.keys(state.workingTree).length === 0),
      ];
      return validation(this.objectives, passed);
    },
    hints: [
      "Git registra cambios preparados en un commit que apunta a su padre.",
      'Revisa el estado, prepara README.md y crea un commit con `git commit -m "..."`.',
      'git add README.md\ngit commit -m "docs: actualiza README"',
    ],
  },
  {
    id: "branches",
    title: "Reto 2 · Rama de trabajo",
    description: "Crea feature desde main, trabaja en esa rama y conserva main intacta.",
    objective: "La rama feature debe contener tu nuevo commit, mientras main sigue apuntando a su commit original.",
    objectives: [
      { id: "feature-branch", label: "Existe feature y parte del commit original de main." },
      { id: "feature-commit", label: "feature contiene un commit propio sobre el commit inicial." },
      { id: "main-unchanged", label: "main no se movió y HEAD está en feature." },
    ],
    setupState: () => createInitialState({
      commits: [commit("c1", "base", [], { "app.conf": "port=8080" })],
      branches: { main: "c1" },
      head: { type: "branch", ref: "main" },
      workingTree: { "app.conf": "port=9090" },
    }),
    validate(state) {
      const featureTip = state.commits[state.branches.feature];
      const passed = [
        Boolean(featureTip && isAncestor(state, "c1", featureTip.id)),
        Boolean(featureTip && featureTip.id !== "c1" && featureTip.parents.includes("c1")),
        Boolean(state.branches.main === "c1" && state.head.type === "branch" && state.head.ref === "feature"),
      ];
      return validation(this.objectives, passed);
    },
    hints: [
      "Una rama nueva comienza en el commit actual; los commits posteriores solo mueven esa rama.",
      'Usa `git checkout -b feature`, prepara app.conf y confirma el cambio.',
      'git checkout -b feature\ngit add app.conf\ngit commit -m "feat: actualiza el puerto"',
    ],
  },
  {
    id: "fast-forward",
    title: "Reto 3 · Fusión Fast-Forward",
    description: "Integra feature en main con avance rápido, sin crear un commit de merge.",
    objective: "Haz que main avance hasta el commit de feature mediante git merge.",
    objectives: [
      { id: "main-integrated", label: "main apunta al commit que estaba en feature." },
      { id: "fast-forward", label: "La integración conserva la historia lineal (sin commit de merge)." },
      { id: "head-main", label: "HEAD quedó en main." },
    ],
    setupState: () => createInitialState({
      commits: [
        commit("c1", "base", [], { "README.md": "inicio" }),
        commit("c2", "añade feature", ["c1"], { "README.md": "inicio", "feature.txt": "listo" }, 1),
      ],
      branches: { main: "c1", feature: "c2" },
      head: { type: "branch", ref: "main" },
    }),
    validate(state) {
      const passed = [
        state.branches.main === "c2",
        Boolean(state.commits[state.branches.main]?.parents.length === 1 && isAncestor(state, "c1", "c2")),
        state.head.type === "branch" && state.head.ref === "main",
      ];
      return validation(this.objectives, passed);
    },
    hints: [
      "Si la punta de la rama actual es ancestro de la rama entrante, no hace falta crear otro commit.",
      "Estando en main, fusiona feature con `git merge feature`.",
      "git merge feature",
    ],
  },
  {
    id: "three-way",
    title: "Reto 4 · Fusión de tres vías",
    description: "Integra hotfix en main; cada rama tiene cambios distintos desde una base común.",
    objective: "Crea en main un commit con dos padres que conserve los cambios de main y hotfix.",
    objectives: [
      { id: "merge-commit", label: "main apunta a un commit de merge con dos padres." },
      { id: "both-histories", label: "El commit de merge conserva los cambios de ambas ramas." },
      { id: "head-main", label: "HEAD sigue en main y hotfix conserva su punta original." },
    ],
    setupState: () => createInitialState({
      commits: [
        commit("c1", "base compartida", [], { "README.md": "inicio" }),
        commit("c2", "cambio principal", ["c1"], { "README.md": "inicio", "app.conf": "port=8080" }, 1),
        commit("c3", "corrección urgente", ["c1"], { "README.md": "inicio", "security.conf": "tls=on" }, 2),
      ],
      branches: { main: "c2", hotfix: "c3" },
      head: { type: "branch", ref: "main" },
    }),
    validate(state) {
      const merge = state.commits[state.branches.main];
      const passed = [
        Boolean(merge && merge.parents.length === 2),
        Boolean(merge && isAncestor(state, "c2", merge.id) && isAncestor(state, "c3", merge.id)
          && merge.files["app.conf"] === "port=8080" && merge.files["security.conf"] === "tls=on"),
        Boolean(state.head.type === "branch" && state.head.ref === "main" && state.branches.hotfix === "c3"),
      ];
      return validation(this.objectives, passed);
    },
    hints: [
      "Cuando ambas ramas avanzan desde una base común, Git crea un commit que conecta las dos historias.",
      "Colócate en main y ejecuta `git merge hotfix`.",
      "git merge hotfix",
    ],
  },
];

function validation(objectives, passed) {
  const results = objectives.map((item, index) => ({ ...item, passed: Boolean(passed[index]) }));
  return { completed: results.every((item) => item.passed), objectives: results };
}

export function missionById(id) {
  return missions.find((mission) => mission.id === id);
}

export function validateMission(id, state) {
  const mission = missionById(id);
  if (!mission) throw new Error(`Misión desconocida: ${id}`);
  return mission.validate(state);
}

export function promptRef(state) {
  return state.head.type === "branch" ? state.head.ref : `HEAD separado · ${currentCommitId(state)}`;
}
