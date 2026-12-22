// Temporada de Natal: de 1º de dezembro até o Dia de Reis (6 de janeiro).
export const isChristmasSeason = (date = new Date()) =>
  date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);
