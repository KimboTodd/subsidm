import { type Character } from '@/lib/Character';

export function saveLocalCharacter(character: Character) {
  const characters = JSON.parse(localStorage.getItem('characters') || '[]');
  const characterIndex = characters.findIndex(
    (storedCharacter: Character) => storedCharacter.id === character.id,
  );

  if (characterIndex === -1) {
    characters.push(character);
  } else {
    characters[characterIndex] = character;
  }

  localStorage.setItem('characters', JSON.stringify(characters));
}
