import mongoose, { type ClientSession, type Types } from "mongoose";
import { AppError } from "../../core/errors/app-error.js";
import { getPreset, MODULES } from "../business-types/index.js";
import { Business, type BusinessDocument } from "./business.model.js";
import type {
  CreateBusinessInput,
  UpdateBusinessInput,
  UpdateModulesInput,
} from "./businesses.schemas.js";

/** Permet à une feature de créer ses données par défaut, dans la même transaction que le commerce. */
export type BusinessCreatedHook = (
  business: BusinessDocument,
  session: ClientSession,
) => Promise<void>;

const businessNotFound = () =>
  new AppError("BUSINESS_NOT_FOUND", "Commerce introuvable", 404);

export async function createBusiness(
  input: CreateBusinessInput,
  hooks: BusinessCreatedHook[],
): Promise<BusinessDocument> {
  const preset = getPreset(input.type);

  return mongoose.connection.transaction(async (session) => {
    const business = new Business({
      ...input,
      modules: [...preset.modules],
      settings: { defaultVatRate: preset.defaultVatRate, ...input.settings },
    });
    await business.save({ session });
    // Une transaction MongoDB n'accepte pas d'opérations parallèles.
    for (const hook of hooks) await hook(business, session);
    return business;
  });
}

export async function getBusiness(
  id: Types.ObjectId,
): Promise<BusinessDocument> {
  const business = await Business.findById(id);
  if (!business) throw businessNotFound();
  return business;
}

/** `{ phone: "…" }` → `{ "contact.phone": "…" }`, pour ne pas effacer les champs voisins. */
const withPrefix = (prefix: string, values: object = {}) =>
  Object.fromEntries(
    Object.entries(values).map(([key, value]) => [`${prefix}.${key}`, value]),
  );

export async function updateBusiness(
  id: Types.ObjectId,
  { contact, settings, ...fields }: UpdateBusinessInput,
): Promise<BusinessDocument> {
  const business = await Business.findByIdAndUpdate(
    id,
    {
      $set: {
        ...fields,
        ...withPrefix("contact", contact),
        ...withPrefix("settings", settings),
      },
    },
    { returnDocument: "after", runValidators: true },
  );
  if (!business) throw businessNotFound();
  return business;
}

export async function updateModules(
  id: Types.ObjectId,
  changes: UpdateModulesInput,
): Promise<BusinessDocument> {
  const enabled = MODULES.filter((module) => changes[module] === true);
  const disabled = MODULES.filter((module) => changes[module] === false);

  // Une seule opération atomique : deux modifications simultanées ne s'écrasent pas.
  const business = await Business.findByIdAndUpdate(
    id,
    [
      {
        $set: {
          modules: {
            $setUnion: [{ $setDifference: ["$modules", disabled] }, enabled],
          },
        },
      },
    ],
    { returnDocument: "after", updatePipeline: true },
  );
  if (!business) throw businessNotFound();
  return business;
}
