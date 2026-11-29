// strings/khipu3d.ts: ES/EN strings owned by the khipu3d role of the UI/UX redesign; i18n.ts merges them after the core dictionary.
// A key that already exists in i18n.ts is overridden here (the later spread wins), so the core file is never edited by a role.

export const EN = {
  'k3.h2': 'The khipu in 3D',
  'k3.why': 'A khipu is a three-dimensional object: knots, twist and order sit in space. A flat photo loses part of that, so digitizing in 3D keeps what a reading needs.',
  'k3.aria.one': 'Khipu {a} in 3D, {na} cords. Drag with the pointer or press the left and right arrow keys to rotate it.',
  'k3.aria.two': 'Two khipus in 3D: {a} with {na} cords and {b} with {nb} cords. Drag with the pointer or press the left and right arrow keys to rotate them.',
  'k3.title': '{id} · {n} cords',
  'k3.rotate': 'Rotate',
  'k3.left': 'Rotate left',
  'k3.right': 'Rotate right',
  'k3.loading': 'Loading the khipu…',
  'k3.fail': 'The 3D view could not load the khipu data.',
  'k3.credit': 'Shape based on {model} (Sketchfab), {lic}.',
  'k3.model': '"Quipu" by Daganibulo',
  'k3.lic': 'CC BY-NC 4.0',
  'k3.changes': 'Changes: cords, colors and knots regenerated from Chiqaq data; own drawing on a canvas. Non-commercial use.',
} as const;

export const ES: Record<keyof typeof EN, string> = {
  'k3.h2': 'El khipu en 3D',
  'k3.why': 'Un khipu es un objeto en tres dimensiones: los nudos, el torcido y el orden están en el espacio. Una foto plana pierde parte de eso, y digitalizar en 3D conserva lo que necesita una lectura.',
  'k3.aria.one': 'Khipu {a} en 3D, {na} cuerdas. Arrastre con el puntero o use las flechas izquierda y derecha para girarlo.',
  'k3.aria.two': 'Dos khipus en 3D: {a} con {na} cuerdas y {b} con {nb} cuerdas. Arrastre con el puntero o use las flechas izquierda y derecha para girarlos.',
  'k3.title': '{id} · {n} cuerdas',
  'k3.rotate': 'Girar',
  'k3.left': 'Girar a la izquierda',
  'k3.right': 'Girar a la derecha',
  'k3.loading': 'Cargando el khipu…',
  'k3.fail': 'La vista 3D no pudo cargar los datos del khipu.',
  'k3.credit': 'Forma basada en {model} (Sketchfab), {lic}.',
  'k3.model': '«Quipu» de Daganibulo',
  'k3.lic': 'CC BY-NC 4.0',
  'k3.changes': 'Cambios: cuerdas, colores y nudos regenerados con los datos de Chiqaq; dibujo propio en canvas. Uso no comercial.',
};
