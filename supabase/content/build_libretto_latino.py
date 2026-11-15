#!/usr/bin/env python3
"""Generates libretto_latino.sql: the public-domain songs of the parish booklet
«Jubilate Deo» (Latin liturgical texts), with the booklet numbers.

- New songs are created and published (skipped if the number is already used).
- The songs loaded earlier by primi_canti.sql keep their id (recordings and
  scores stay attached): they only receive the booklet number, and «Tantum
  ergo» becomes the full «Pange lingua» (n. 357), keeping its chords.

The SQL runs as the earliest active administrator through
public.admin_save_song, so every change has a normal revision history.

    python3 supabase/content/build_libretto_latino.py > supabase/content/libretto_latino.sql
"""
import json

SOURCE = "Libretto «Jubilate Deo», Comunità Pastorale «Famiglia di Nazaret»"


def V(*lines):
    return ("verse", list(lines))


def R(*lines):
    return ("chorus", list(lines))


def content(blocks, sequence=None):
    sections, keys, counters = [], [], {"verse": 0, "chorus": 0}
    for kind, lines in blocks:
        counters[kind] += 1
        n = counters[kind]
        key = f"{'v' if kind == 'verse' else 'c'}{n}"
        label = f"Strofa {n}" if kind == "verse" else ("Ritornello" if n == 1 else f"Ritornello {n}")
        for l in lines:
            assert len(l) <= 300, l
        sections.append({"key": key, "kind": kind, "label": label, "lines": lines})
        keys.append(key)
    return {"sections": sections, "sequence": sequence or keys}


def with_chorus(chorus, verses, chorus_at_end=True):
    """Chorus first, then after every verse."""
    blocks = [R(*chorus)] + [V(*v) for v in verses]
    seq = ["c1"]
    for i in range(len(verses)):
        seq += [f"v{i + 1}", "c1"] if chorus_at_end else [f"v{i + 1}"]
    return content(blocks, seq)


NEW = [
    {
        "number": 13, "title": "Adoro te devote", "author": "San Tommaso d'Aquino (XIII sec.)",
        "categories": ["adorazione", "comunione"],
        "content": content([
            V("Adóro te devóte, látens Déitas,", "quae sub his figúris vere látitas:", "tibi se cor meum totum súbicit,", "quia te contémplans totum déficit."),
            V("Visus, tactus, gustus in te fállitur,", "sed audítu solo tuto créditur:", "credo quidquid dixit Dei Fílius;", "nil hoc verbo veritátis vérius."),
            V("In cruce latébat sola Déitas,", "at hic latet simul et humánitas:", "ambo tamen credens atque cónfitens,", "peto quod petívit latro paénitens."),
            V("Plagas, sicut Thomas, non intúeor,", "Deum tamen meum te confíteor.", "Fac me tibi semper magis crédere,", "in te spem habére, te dilígere."),
            V("O memoriále mortis Dómini,", "panis vivus, vitam praestans hómini,", "praesta meae menti de te vívere,", "et te illi semper dulce sápere."),
            V("Pie pellicáne, Iesu Dómine,", "me immúndum munda tuo sánguine,", "cuius una stilla salvum fácere", "totum mundum quit ab omni scélere."),
            V("Iesu, quem velátum nunc aspício,", "oro fiat illud quod tam sítio:", "ut te reveláta cernens fácie,", "visu sim beátus tuae glóriae. Amen."),
        ]),
    },
    {
        "number": 50, "title": "Anima Christi", "author": "Preghiera latina del XIV secolo",
        "categories": ["comunione", "adorazione"],
        "content": with_chorus(
            ["Anima Christi, sanctifica me.", "Corpus Christi, salva me.", "Sanguis Christi, inebria me.", "Aqua lateris Christi, lava me."],
            [
                ["Passio Christi, conforta me.", "O bone Iesu, exaudi me.", "Intra vulnera tua absconde me,", "absconde me."],
                ["Ne permittas a te me separari.", "Ab hoste maligno defende me.", "In hora mortis meae voca me,", "voca me."],
                ["Et iube me venire ad te,", "ut cum sanctis tuis laudem te", "per infinita saecula saeculorum.", "Amen."],
            ],
        ),
    },
    {
        "number": 56, "title": "Attende, Domine", "author": "Inno mozarabico (X sec.)",
        "categories": ["quaresima", "atto-penitenziale"],
        "content": with_chorus(
            ["Attende, Domine, et miserere,", "quia peccavimus tibi."],
            [
                ["Ad te, Rex summe, omnium Redemptor,", "oculos nostros sublevamus flentes:", "exaudi, Christe, supplicantum preces."],
                ["Dextera Patris, lapis angularis,", "via salutis, ianua caelestis,", "ablue nostri maculas delicti."],
                ["Rogamus, Deus, tuam maiestatem:", "auribus sacris gemitus exaudi:", "crimina nostra placidus indulge."],
                ["Tibi fatemur crimina admissa:", "contrito corde pandimus occulta:", "tua, Redemptor, pietas ignoscat."],
                ["Innocens captus, nec repugnans ductus,", "testibus falsis pro impiis damnatus:", "quos redemisti, tu conserva, Christe."],
            ],
        ),
    },
    {
        "number": 69, "title": "Ave maris stella", "author": "Inno latino (IX sec.)",
        "categories": ["canti-mariani"],
        "content": content([
            V("Ave, maris stella,", "Dei Mater alma,", "atque semper Virgo,", "felix caeli porta."),
            V("Sumens illud Ave", "Gabrielis ore,", "funda nos in pace,", "mutans Evae nomen."),
            V("Solve vincla reis,", "profer lumen caecis,", "mala nostra pelle,", "bona cuncta posce."),
            V("Monstra te esse matrem,", "sumat per te preces", "qui pro nobis natus", "tulit esse tuus."),
            V("Virgo singularis,", "inter omnes mitis,", "nos culpis solutos", "mites fac et castos."),
            V("Vitam praesta puram,", "iter para tutum,", "ut videntes Iesum", "semper collaetemur."),
            V("Sit laus Deo Patri,", "summo Christo decus,", "Spiritui Sancto", "tribus honor unus. Amen."),
        ]),
    },
    {
        "number": 71, "title": "Ave Regina caelorum", "author": "Antifona mariana (XII sec.)",
        "categories": ["canti-mariani", "quaresima"],
        "content": content([
            V("Ave, Regina caelorum,", "ave, Domina angelorum:", "salve, radix, salve, porta,", "ex qua mundo lux est orta."),
            V("Gaude, Virgo gloriosa,", "super omnes speciosa:", "vale, o valde decora,", "et pro nobis Christum exora."),
        ]),
    },
    {
        "number": 72, "title": "Ave verum corpus", "author": "Inno eucaristico (XIV sec.)",
        "categories": ["comunione", "adorazione"],
        "content": content([
            V("Ave, verum corpus natum de Maria Virgine,", "vere passum, immolatum in cruce pro homine,",
              "cuius latus perforatum fluxit aqua et sanguine:", "esto nobis praegustatum in mortis examine.",
              "O Iesu dulcis, o Iesu pie, o Iesu, fili Mariae."),
        ]),
    },
    {
        "number": 123, "title": "Christus vincit", "author": "Acclamazioni carolinge (Laudes regiae, VIII sec.)",
        "categories": ["finale"],
        "content": with_chorus(
            ["Christus vincit,", "Christus regnat,", "Christus, Christus imperat."],
            [
                ["Summo Pontifici N.", "et universali Patri", "pax, vita et salus perpetua."],
                ["Episcopo nostro N.", "universo clero ac populo ei commisso", "pax, vita et salus perpetua."],
                ["Tempora bona veniant,", "pax Christi veniat,", "regnum Christi veniat."],
            ],
        ),
    },
    {
        "number": 208, "title": "Gloria in excelsis Deo", "alt_titles": ["Gloria (Missa de Angelis)"], "author": "Testo liturgico latino",
        "categories": ["gloria"],
        "content": content([
            V("Gloria in excelsis Deo", "et in terra pax hominibus bonae voluntatis."),
            V("Laudamus te, benedicimus te,", "adoramus te, glorificamus te,", "gratias agimus tibi propter magnam gloriam tuam,",
              "Domine Deus, Rex caelestis,", "Deus Pater omnipotens."),
            V("Domine Fili unigenite, Iesu Christe,", "Domine Deus, Agnus Dei, Filius Patris,",
              "qui tollis peccata mundi, miserere nobis;", "qui tollis peccata mundi, suscipe deprecationem nostram.",
              "Qui sedes ad dexteram Patris, miserere nobis."),
            V("Quoniam tu solus Sanctus, tu solus Dominus,", "tu solus Altissimus, Iesu Christe,",
              "cum Sancto Spiritu: in gloria Dei Patris.", "Amen."),
        ]),
    },
    {
        "number": 248, "title": "Iesu Rex admirabilis", "author": "Attribuito a San Bernardo di Chiaravalle (XII sec.)",
        "categories": ["comunione", "adorazione"],
        "content": content([
            V("Iesu, Rex admirabilis", "et triumphator nobilis,", "dulcedo ineffabilis,", "totus desiderabilis."),
            V("Mane nobiscum, Domine,", "et nos illustra lumine,", "pulsa mentis caligine,", "mundum reple dulcedine."),
            V("Iesu, flos Matris Virginis,", "amor nostrae dulcedinis,", "tibi laus, honor nominis,", "regnum beatitudinis."),
        ]),
    },
    {
        "number": 326, "title": "O salutaris Hostia", "author": "San Tommaso d'Aquino (XIII sec.)",
        "categories": ["adorazione"],
        "content": content([
            V("O salutaris Hostia,", "quae caeli pandis ostium,", "bella premunt hostilia:", "da robur, fer auxilium."),
            V("Uni trinoque Domino", "sit sempiterna gloria,", "qui vitam sine termino", "nobis donet in patria. Amen."),
        ]),
    },
    {
        "number": 362, "title": "Pater noster", "author": "Testo liturgico latino",
        "categories": [],
        "content": content([
            V("Pater noster, qui es in caelis,", "sanctificetur nomen tuum,", "adveniat regnum tuum,",
              "fiat voluntas tua, sicut in caelo et in terra.", "Panem nostrum cotidianum da nobis hodie,",
              "et dimitte nobis debita nostra,", "sicut et nos dimittimus debitoribus nostris;",
              "et ne nos inducas in tentationem,", "sed libera nos a malo."),
        ]),
    },
    {
        "number": 384, "title": "Regina caeli", "alt_titles": ["Regina coeli"], "author": "Antifona mariana del tempo pasquale (XII sec.)",
        "categories": ["canti-mariani", "pasqua"],
        "content": content([
            V("Regina caeli, laetare, alleluia,", "quia quem meruisti portare, alleluia,",
              "resurrexit sicut dixit, alleluia.", "Ora pro nobis Deum, alleluia."),
        ]),
    },
    {
        "number": 403, "title": "Sanctus", "alt_titles": ["Santo - Sanctus"], "author": "Testo liturgico latino",
        "categories": ["santo"],
        "content": content([
            V("Sanctus, Sanctus, Sanctus", "Dominus Deus Sabaoth.", "Pleni sunt caeli et terra gloria tua.", "Hosanna in excelsis."),
            V("Benedictus qui venit in nomine Domini.", "Hosanna in excelsis."),
        ]),
    },
    {
        "number": 507, "title": "Victimae paschali laudes", "author": "Sequenza pasquale, attribuita a Wipo di Borgogna (XI sec.)",
        "categories": ["pasqua"],
        "content": content([
            V("Victimae paschali laudes", "immolent Christiani."),
            V("Agnus redemit oves:", "Christus innocens Patri", "reconciliavit peccatores."),
            V("Mors et vita duello", "conflixere mirando:", "dux vitae mortuus,", "regnat vivus."),
            V("Dic nobis, Maria,", "quid vidisti in via?"),
            V("Sepulcrum Christi viventis,", "et gloriam vidi resurgentis,", "angelicos testes,", "sudarium et vestes."),
            V("Surrexit Christus spes mea:", "praecedet suos in Galilaeam."),
            V("Scimus Christum surrexisse", "a mortuis vere:", "tu nobis, victor Rex, miserere.", "Amen. Alleluia."),
        ]),
    },
]

# Songs already in the catalogue (primi_canti.sql): matched by title, the id is kept.
RENUMBER = [
    {"title": "Salve Regina", "meta": {"number": 398}},
    {"title": "Tu scendi dalle stelle", "meta": {"number": 487}},
    {"title": "Adeste fideles", "meta": {"number": 504, "alt_titles": ["Venite fedeli", "Venite, adoremus"]}},
]

PANGE_LINGUA = [
    ["Pange, lingua, gloriósi", "Córporis mystérium,", "Sanguinísque pretiósi,", "quem in mundi prétium",
     "fructus ventris generósi", "Rex effúdit géntium."],
    ["Nobis datus, nobis natus", "ex intácta Vírgine,", "et in mundo conversátus,", "sparso verbi sémine,",
     "sui moras incolátus", "miro clausit órdine."],
    ["In suprémae nocte cenae", "recúmbens cum frátribus,", "observáta lege plene", "cibis in legálibus,",
     "cibum turbae duodénae", "se dat suis mánibus."],
    ["Verbum caro, panem verum", "verbo carnem éfficit:", "fitque sanguis Christi merum,", "et si sensus déficit,",
     "ad firmándum cor sincérum", "sola fides súfficit."],
]


def lit(s):
    return "$j$" + s + "$j$"


def main():
    meta_common = {"status": "published", "text_source": SOURCE, "text_rights": "public_domain"}
    print("-- Generated by supabase/content/build_libretto_latino.py. Do not edit by hand.")
    print("-- Public-domain Latin songs of the booklet, with the booklet numbers. Safe to run more than once.")
    print("do $$")
    print("declare v_admin uuid; v_cats uuid[]; v_id uuid; v_content jsonb;")
    print("begin")
    print("  select user_id into v_admin from public.user_roles")
    print("    where role = 'admin' and revoked_at is null order by granted_at limit 1;")
    print("  if v_admin is null then raise exception 'no active administrator'; end if;")
    print("  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);")
    for s in NEW:
        meta = dict(meta_common, number=s["number"], title=s["title"], alt_titles=s.get("alt_titles", []), author=s["author"],
                    text_rights_note="Testo liturgico o devozionale latino anteriore al XIX secolo: pubblico dominio.")
        cats = ", ".join("'" + c + "'" for c in s["categories"]) or "''"
        print(f"  -- {s['number']}. {s['title']}")
        print(f"  if not exists (select 1 from public.songs where number = {s['number']} and deleted_at is null) then")
        print(f"    select array_agg(id) into v_cats from public.song_categories where slug in ({cats});")
        print(f"    perform public.admin_save_song(null, {lit(json.dumps(meta, ensure_ascii=False))}::jsonb,")
        print(f"      {lit(json.dumps(s['content'], ensure_ascii=False))}::jsonb, 'Dal libretto parrocchiale', coalesce(v_cats, '{{}}'));")
        print("  end if;")
    for r in RENUMBER:
        print(f"  -- {r['meta']['number']}. {r['title']} (stesso canto, solo il numero del libretto)")
        print(f"  select id into v_id from public.songs where title = {lit(r['title'])} and deleted_at is null and number is null limit 1;")
        print("  if v_id is not null then")
        print(f"    perform public.admin_save_song(v_id, {lit(json.dumps(r['meta'], ensure_ascii=False))}::jsonb, null, 'Numero del libretto', null);")
        print("  end if;")
    # Tantum ergo -> full Pange lingua, keeping the existing sections and chords.
    extra = [{"key": f"p{i + 1}", "kind": "verse", "label": f"Strofa {i + 1}", "lines": l} for i, l in enumerate(PANGE_LINGUA)]
    meta = {"number": 357, "title": "Pange lingua", "alt_titles": ["Tantum ergo"], "author": "San Tommaso d'Aquino (XIII sec.)",
            "text_source": "Inno «Pange lingua» per la solennità del Corpus Domini; " + SOURCE + "."}
    print("  -- 357. Pange lingua (era «Tantum ergo»: si aggiungono le prime quattro strofe)")
    print("  select id into v_id from public.songs where title = 'Tantum ergo' and deleted_at is null and number is null limit 1;")
    print("  if v_id is not null then")
    print("    v_content := private.revision_content((select current_revision_id from public.songs where id = v_id));")
    print("    v_content := jsonb_set(v_content, '{sections}',")
    print(f"      {lit(json.dumps(extra, ensure_ascii=False))}::jsonb || (")
    print("        select jsonb_agg(case x->>'key' when 'v1' then jsonb_set(x, '{label}', '\"Strofa 5\"')")
    print("          when 'v2' then jsonb_set(x, '{label}', '\"Strofa 6\"') else x end order by o)")
    print("        from jsonb_array_elements(v_content->'sections') with ordinality t(x, o)));")
    print("    v_content := jsonb_set(v_content, '{sequence}', '[\"p1\",\"p2\",\"p3\",\"p4\"]'::jsonb || (v_content->'sequence'));")
    print(f"    perform public.admin_save_song(v_id, {lit(json.dumps(meta, ensure_ascii=False))}::jsonb, v_content, 'Inno completo come nel libretto', null);")
    print("  end if;")
    print("end $$;")


if __name__ == "__main__":
    main()
