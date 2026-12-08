import type { Book, BookId, Profile } from "./types";
import career from "./career.json";
import company from "./company.json";
import personal from "./personal.json";
import about from "./about.json";
import profileJson from "./profile.json";

export const books = [career, company, personal, about] as Book[];
export const profile: Profile = profileJson;

export function getBook(id: BookId): Book {
  const book = books.find((b) => b.id === id);
  if (!book) throw new Error(`Unknown book: ${id}`);
  return book;
}
