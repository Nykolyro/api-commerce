import mongoose from "mongoose";

mongoose.connection.on("error", (error) =>
  console.error("Erreur MongoDB :", error),
);
mongoose.connection.on("disconnected", () =>
  console.warn("MongoDB déconnecté"),
);

export async function connectDatabase(uri: string): Promise<void> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  // Crée collections et index avant la première requête : une transaction échouerait sinon.
  await Promise.all(
    Object.values(mongoose.models).map((model) => model.init()),
  );
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}

export async function isDatabaseReady(): Promise<boolean> {
  const { connection } = mongoose;
  if (
    connection.readyState !== mongoose.ConnectionStates.connected ||
    !connection.db
  )
    return false;

  try {
    await connection.db.command({ ping: 1 }, { timeoutMS: 2000 });
    return true;
  } catch {
    return false;
  }
}
