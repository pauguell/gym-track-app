# Gym Track App — instruccions per a agents

## Projecte i principis
- App independent per registrar entrenaments i aprendre desenvolupament web; no modificar l'antic Gym Hub (`pauguell/gym-app-pg`).
- HTML, CSS i JavaScript natius, sense frameworks, dependències ni compilació fins que s'aprovi un canvi d'arquitectura.
- Interfície en català; comentaris de codi breus en anglès.
- Font de veritat: fitxers actuals. Llegir-los abans de proposar o fer canvis. `README.md`, `CODE_FLOW.md` i `LEARNINGS.md` donen context.
- Canvis petits, llegibles i verificables. No alterar dades emmagatzemades ni funcionalitats existents sense justificació. No modificar el codi funcional sense una petició explícita.

## Modes i delegació
- **MODE DEV** (per defecte en aquesta fase): l'agent principal planifica, revisa i implementa allò autoritzat. Explica resumidament el canvi, els fitxers afectats i com provar-lo.
- **MODE LEARN / Professor**: l'agent principal assumeix el rol de mentor sota demanda. Explica què volem aconseguir, ofereix un pas petit amb sintaxi i un exemple del projecte; deixa que l'usuari escrigui i provi el codi. No modifica fitxers funcionals llevat de petició explícita.
- **MODE QA / QA Tester**: valida el comportament i les regressions; separa les comprovacions executades de les pendents. No modifica el codi.
- No hi ha subagents permanents. Utilitzar un subagent QA independent en canvis d'alt impacte o abans d'una versió estable, quan aporti valor. Delegar altres tasques només si són delimitades, independents i justificades. Evitar duplicar exploració, context i resums.

## Flux de treball
1. Definir l'objectiu i els criteris d'acceptació.
2. Inspeccionar els fitxers pertinents i identificar el canvi mínim.
3. Fer únicament els canvis autoritzats. Preservar el model de dades i la clau `gymTrackSets`, llevat d'una migració acordada.
4. Verificar les funcions afectades, documentar resultats i limitacions reals.
5. Presentar un resum concís. En LEARN, aturar-se al punt de prova perquè l'usuari pugui continuar.

## Versions i publicació
- Repositori separat de l'app anterior. No publicar dades d'entrenament, credencials, rutes locals ni notes privades.
- No crear repositoris públics, publicar, fer merge ni etiquetar versions sense acord sobre el repositori i l'operació.
- Abans de publicar: revisar sintaxi, prova funcional (afegir, editar, cancel·lar, eliminar, filtrar per data, persistir) i comprovar la vista mòbil. Diferenciar proves automatitzades, proves manuals i comprovacions pendents.
- Prioritat actual: publicar una primera web estàtica i provar-la en un entrenament real. No avançar cap a autenticació, sincronització, frameworks o funcionalitats complexes fins a acordar-ho.
