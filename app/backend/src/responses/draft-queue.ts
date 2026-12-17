// Los guardados ya se excluyen entre sí en PostgreSQL (Project FOR UPDATE).
// Esperar aquí evita ocupar conexiones mientras otro borrador del mismo
// proceso tiene el turno. El bloqueo de la base sigue siendo indispensable.
export class DraftQueue {
  private readonly tails = new Map<string, Promise<void>>();

  async run<T>(projectId: string, save: () => Promise<T>): Promise<T> {
    const previous = this.tails.get(projectId) ?? Promise.resolve();
    const result = previous.then(save);
    // Propagar el error al solicitante, nunca al siguiente guardado.
    const tail = result.then(
      () => undefined,
      () => undefined,
    );
    this.tails.set(projectId, tail);
    try {
      return await result;
    } finally {
      if (this.tails.get(projectId) === tail) this.tails.delete(projectId);
    }
  }
}
