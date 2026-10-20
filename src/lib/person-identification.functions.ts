import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { personIdentificationInputSchema, personIdentificationUpdate } from "@/lib/person-identification-input";

export const savePersonIdentification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => personIdentificationInputSchema.parse(data))
  .handler(async ({ data, context }) => {
    const { data: staff, error: roleError } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    if (roleError || staff !== true) throw new Error("Only approved staff can save identification");
    const { data: person, error } = await context.supabase.from("people")
      .update(personIdentificationUpdate(data)).eq("id", data.id)
      .select("id, national_id, national_id_issued_date, national_id_expiry_date, driver_license_number, driver_license_issued_date, driver_license_expiry_date").single();
    if (error) throw error;
    return person;
  });