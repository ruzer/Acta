BEGIN;
DROP TRIGGER invitation_scope_creation_only ON public."InvitationQuestion";
DROP FUNCTION public.invitation_scope_creation_only();

CREATE FUNCTION public.invitation_scope_extension() RETURNS trigger
LANGUAGE plpgsql VOLATILE SECURITY INVOKER
SET search_path = pg_catalog, public AS $$
DECLARE
  org uuid;
  sealed boolean;
  revoked timestamptz;
BEGIN
  SELECT p."organizationId" INTO org
    FROM public."Project" p
   WHERE p.id = NEW."projectId" AND p.lifecycle = 'ACTIVE'
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Proyecto no disponible' USING ERRCODE = '23514';
  END IF;

  SELECT i."scopeSealed", i."revokedAt" INTO sealed, revoked
    FROM public."ResponseInvitation" i
   WHERE i.id = NEW."invitationId" AND i."projectId" = NEW."projectId"
     AND i."organizationId" = org
   FOR UPDATE;
  IF NOT FOUND OR revoked IS NOT NULL THEN
    RAISE EXCEPTION 'Invitación no disponible' USING ERRCODE = '23514';
  END IF;

  -- Sin sello solo se construye el alcance inicial en la transacción de alta.
  -- Al ampliar, el recuento debe ver lo confirmado mientras se esperaba.
  IF sealed AND current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'La ampliación requiere READ COMMITTED' USING ERRCODE = '25000';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public."Question" q
     WHERE q.id = NEW."questionId" AND q."projectId" = NEW."projectId"
       AND q.publication = 'PUBLISHED'
       AND NOT EXISTS (
         SELECT 1 FROM public."QuestionDisposition" d
          WHERE d."questionId" = q.id AND d."projectId" = q."projectId"
            AND d."revokedAt" IS NULL
       )
  ) THEN
    RAISE EXCEPTION 'Pregunta no disponible' USING ERRCODE = '23514';
  END IF;
  IF (SELECT count(*) FROM public."InvitationQuestion"
       WHERE "invitationId" = NEW."invitationId") >= 500 THEN
    RAISE EXCEPTION 'Máximo de 500 preguntas distintas' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.invitation_scope_extension() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.invitation_scope_extension() TO requirements_app;
CREATE TRIGGER invitation_scope_extension BEFORE INSERT ON public."InvitationQuestion"
FOR EACH ROW EXECUTE FUNCTION public.invitation_scope_extension();
COMMIT;
