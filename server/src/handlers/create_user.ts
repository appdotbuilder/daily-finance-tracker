import { type User } from '../schema';

export async function createUser(input: { email: string; name: string }): Promise<User> {
    // This is a placeholder declaration! Real code should be implemented here.
    // The goal of this handler is creating a new user and persisting it in the database.
    return Promise.resolve({
        id: 0, // Placeholder ID
        email: input.email,
        name: input.name,
        created_at: new Date(),
        updated_at: new Date()
    } as User);
}