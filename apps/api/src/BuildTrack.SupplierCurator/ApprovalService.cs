using System.Text.Json.Nodes;
using static BuildTrack.SupplierCurator.Json;

namespace BuildTrack.SupplierCurator;

public record CityInput(string CodigoIbge, string Nome, string Uf, bool Ativa, int RaioKm, string[]? Vizinhas);
public record CategoryInput(
    string Nome, string Grupo, string Tipo, string[]? Termos, string[]? Sinonimos, string[]? Cnaes, bool ExigeRegistro);

/// <summary>
/// Configuração e aprovação, com o papel curador_aprovacao: o único que grava em platform_suppliers.
/// </summary>
public class ApprovalService(Db db)
{
    public async Task<object> OverviewAsync(CancellationToken ct) => new
    {
        cidades = await db.QueryAsync("SELECT * FROM curador_fornecedores.cidades ORDER BY nome", ct),
        categorias = await db.QueryAsync("SELECT * FROM curador_fornecedores.categorias ORDER BY grupo, nome", ct),
        categoriasCatalogo = await CatalogCategoriesAsync(ct),
        execucoes = await db.QueryAsync(
            """
            SELECT e.id, e.competencia, e.status, COUNT(l.id)::int AS lotes,
                   COUNT(l.id) FILTER (WHERE l.status = 'concluido')::int AS concluidos,
                   COALESCE(SUM(l.custo_centavos), 0)::int AS custo_centavos, MAX(l.erro) AS erro
            FROM curador_fornecedores.execucoes e LEFT JOIN curador_fornecedores.lotes l ON l.execucao_id = e.id
            GROUP BY e.id ORDER BY e.competencia DESC LIMIT 12
            """, ct),
        propostas = await db.QueryAsync(
            """
            SELECT id, tipo, identificador_tipo, identificador, dados, justificativa, confianca
            FROM curador_fornecedores.propostas WHERE status = 'pendente' ORDER BY criado_em LIMIT 200
            """, ct),
        pendencias = await db.QueryAsync(
            """
            SELECT id, motivo, descricao, referencia FROM curador_fornecedores.pendencias
            WHERE status = 'aberta' ORDER BY criado_em LIMIT 200
            """, ct)
    };

    private async Task<List<JsonObject>> CatalogCategoriesAsync(CancellationToken ct)
    {
        var view = await db.QueryAsync("SELECT to_regclass('curador_fornecedores.categorias_catalogo') IS NOT NULL AS existe", ct);
        return (bool)view[0]["existe"]!
            ? await db.QueryAsync("SELECT nome FROM curador_fornecedores.categorias_catalogo ORDER BY nome", ct)
            : [];
    }

    public Task SaveCityAsync(CityInput city, CancellationToken ct)
    {
        var neighbors = (city.Vizinhas ?? []).Select(Digits).Where(code => code.Length > 0).Distinct().ToArray();
        if (Digits(city.CodigoIbge).Length != 7 || neighbors.Any(code => code.Length != 7))
            throw new ArgumentException("O código IBGE tem 7 dígitos.");
        if (string.IsNullOrWhiteSpace(city.Nome) || city.Uf?.Trim().Length != 2)
            throw new ArgumentException("Informe o nome e a UF.");
        return db.ExecuteAsync(
            """
            INSERT INTO curador_fornecedores.cidades (codigo_ibge, nome, uf, ativa, raio_km, vizinhas)
            VALUES (@c, @n, @u, @a, @r, @v)
            ON CONFLICT (codigo_ibge) DO UPDATE SET nome = @n, uf = @u, ativa = @a, raio_km = @r, vizinhas = @v
            """, ct, ("c", Digits(city.CodigoIbge)), ("n", city.Nome.Trim()), ("u", city.Uf.Trim().ToUpperInvariant()),
            ("a", city.Ativa), ("r", Math.Max(0, city.RaioKm)), ("v", neighbors));
    }

    public async Task SaveCategoryAsync(CategoryInput category, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(category.Nome) || string.IsNullOrWhiteSpace(category.Grupo))
            throw new ArgumentException("Informe o nome e o grupo.");
        if (category.Tipo is not ("material" or "servico" or "profissional" or "comercio"))
            throw new ArgumentException("Tipo de categoria inválido.");
        var cnaes = (category.Cnaes ?? []).Select(Digits).Where(code => code.Length > 0).Distinct().ToArray();
        var known = await db.QueryAsync("SELECT codigo FROM curador_fornecedores.cnaes WHERE codigo = ANY(@c)", ct, ("c", cnaes));
        if (known.Count != cnaes.Length)
            throw new ArgumentException("Há CNAE fora da tabela oficial. Importe os CNAEs e confira os códigos.");
        await db.ExecuteAsync(
            """
            INSERT INTO curador_fornecedores.categorias (nome, grupo, tipo, termos, sinonimos, cnaes, exige_registro)
            VALUES (@n, @g, @t, @te, @si, @c, @e)
            ON CONFLICT (nome) DO UPDATE SET grupo = @g, tipo = @t, termos = @te, sinonimos = @si, cnaes = @c, exige_registro = @e
            """, ct, ("n", category.Nome.Trim()), ("g", category.Grupo.Trim()), ("t", category.Tipo),
            ("te", category.Termos ?? []), ("si", category.Sinonimos ?? []), ("c", cnaes), ("e", category.ExigeRegistro));
    }

    /// <summary>Agenda a execução do mês, reabrindo-a se parou. Só o worker executa.</summary>
    public Task EnqueueAsync(DateTimeOffset now, CancellationToken ct) => db.ExecuteAsync(
        """
        INSERT INTO curador_fornecedores.execucoes (competencia) VALUES (@m)
        ON CONFLICT (competencia) DO UPDATE SET status = 'pendente', erro = NULL, atualizado_em = now()
        WHERE execucoes.status <> 'executando'
        """, ct, ("m", now.ToOffset(TimeSpan.FromHours(-3)).ToString("yyyy-MM")));

    public async Task<bool> ResolvePendingAsync(Guid id, CancellationToken ct) => await db.ExecuteAsync(
        "UPDATE curador_fornecedores.pendencias SET status = 'resolvida' WHERE id = @id AND status = 'aberta'",
        ct, ("id", id)) == 1;

    /// <returns>Falso se a proposta não existe ou já foi decidida.</returns>
    public async Task<bool> DecideAsync(Guid id, bool approve, Guid decidedBy, CancellationToken ct)
    {
        await using var connection = await db.OpenAsync(ct);
        await using var transaction = await connection.BeginTransactionAsync(ct);
        var rows = await Db.QueryAsync(connection,
            """
            SELECT identificador_tipo, identificador, dados, confianca FROM curador_fornecedores.propostas
            WHERE id = @id AND status = 'pendente' FOR UPDATE
            """, ct, ("id", id));
        if (rows.Count == 0) return false;
        if (approve) await ApplyAsync(connection, rows[0], ct);
        await using var update = Db.Command(connection,
            "UPDATE curador_fornecedores.propostas SET status = @s, decidido_por = @u, decidido_em = now() WHERE id = @id",
            ("s", approve ? "aprovada" : "rejeitada"), ("u", decidedBy), ("id", id));
        await update.ExecuteNonQueryAsync(ct);
        await transaction.CommitAsync(ct);
        return true;
    }

    private static async Task ApplyAsync(Npgsql.NpgsqlConnection connection, JsonObject proposal, CancellationToken ct)
    {
        var data = (JsonObject)proposal["dados"]!;
        var contact = data["contato_comercial"] as JsonObject ?? new JsonObject();
        var served = data["cidades_atendidas"] as JsonArray ?? [];
        var headquarters = Text(data, "cidade_sede_ibge");
        var seat = served.OfType<JsonObject>().FirstOrDefault(c => Text(c, "codigo_ibge") == headquarters);
        var type = (string)proposal["identificador_tipo"]!;
        var identifier = (string)proposal["identificador"]!;

        var current = await Db.QueryAsync(connection,
            """
            SELECT categories, served_cities, sources FROM public.platform_suppliers
            WHERE identifier_type = @t AND identifier = @i FOR UPDATE
            """, ct, ("t", type), ("i", identifier));
        var merged = current.Count == 0 ? new JsonObject() : new JsonObject
        {
            ["categorias"] = current[0]["categories"]!.DeepClone(),
            ["cidades_atendidas"] = current[0]["served_cities"]!.DeepClone(),
            ["fontes"] = current[0]["sources"]!.DeepClone()
        };
        merged = Merge(merged, new JsonObject
        {
            ["categorias"] = data["categorias"]?.DeepClone() ?? new JsonArray(),
            ["cidades_atendidas"] = served.DeepClone(),
            ["fontes"] = data["fontes"]?.DeepClone() ?? new JsonArray()
        });

        // Valores ausentes na proposta nunca apagam os já cadastrados.
        await using var command = Db.Command(connection,
            """
            INSERT INTO public.platform_suppliers AS s (identifier_type, identifier, name, headquarters_ibge, headquarters_city,
                state, phone, email, site, address, categories, served_cities, sources, confidence)
            VALUES (@t, @i, @name, @ibge, @city, @uf, @phone, @email, @site, @address, @categories, @served, @sources, @confidence)
            ON CONFLICT (identifier_type, identifier) DO UPDATE SET
                name = @name, headquarters_ibge = COALESCE(@ibge, s.headquarters_ibge),
                headquarters_city = COALESCE(@city, s.headquarters_city), state = COALESCE(@uf, s.state),
                phone = COALESCE(@phone, s.phone), email = COALESCE(@email, s.email), site = COALESCE(@site, s.site),
                address = COALESCE(@address, s.address), categories = @categories, served_cities = @served,
                sources = @sources, confidence = @confidence, updated_at = now()
            """,
            ("t", type), ("i", identifier), ("name", Text(data, "nome")!), ("ibge", Typed(headquarters)),
            ("city", Typed(seat == null ? null : Text(seat, "nome"))), ("uf", Typed(seat == null ? null : Text(seat, "uf"))),
            ("phone", Typed(Text(contact, "telefone"))), ("email", Typed(Text(contact, "email"))),
            ("site", Typed(Text(contact, "site"))), ("address", Typed(Text(contact, "endereco"))),
            ("categories", Strings(merged, "categorias")),
            ("served", new Jsonb(merged["cidades_atendidas"]!.ToJsonString())),
            ("sources", new Jsonb(merged["fontes"]!.ToJsonString())),
            ("confidence", proposal["confianca"]!.GetValue<decimal>()));
        await command.ExecuteNonQueryAsync(ct);
    }

    // Parâmetros nulos usados em COALESCE precisam de tipo.
    private static object Typed(string? value) => new Npgsql.NpgsqlParameter<string?> { TypedValue = value };
}
