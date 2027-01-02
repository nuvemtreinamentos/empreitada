using System.Text.Json;
using System.Text.Json.Nodes;
using Npgsql;
using NpgsqlTypes;

namespace BuildTrack.SupplierCurator;

/// <summary>Marca um parâmetro como jsonb.</summary>
public record Jsonb(string Value);

/// <summary>Texto que pode ser nulo e precisa ter o tipo declarado.</summary>
public record TextValue(string? Value);

/// <summary>SQL parametrizado sobre o banco, restrito ao papel informado.</summary>
public sealed class Db(string connectionString, string? role = null) : IAsyncDisposable
{
    private readonly NpgsqlDataSource _source = NpgsqlDataSource.Create(connectionString);

    /// <summary>Assume o papel a cada abertura, pois o pool desfaz o SET ROLE ao devolver a conexão.</summary>
    public async ValueTask<NpgsqlConnection> OpenAsync(CancellationToken ct)
    {
        var connection = await _source.OpenConnectionAsync(ct);
        if (role is null) return connection;
        try
        {
            await using var command = new NpgsqlCommand($"SET ROLE \"{role}\"", connection);
            await command.ExecuteNonQueryAsync(ct);
            return connection;
        }
        catch
        {
            await connection.DisposeAsync();
            throw;
        }
    }

    public static NpgsqlCommand Command(NpgsqlConnection connection, string sql, params (string Name, object? Value)[] args)
    {
        var command = new NpgsqlCommand(sql, connection);
        foreach (var (name, value) in args)
        {
            if (value is Jsonb json) command.Parameters.AddWithValue(name, NpgsqlDbType.Jsonb, json.Value);
            else if (value is TextValue text) command.Parameters.AddWithValue(name, NpgsqlDbType.Text, (object?)text.Value ?? DBNull.Value);
            else command.Parameters.AddWithValue(name, value ?? DBNull.Value);
        }
        return command;
    }

    public async Task<int> ExecuteAsync(string sql, CancellationToken ct, params (string, object?)[] args)
    {
        await using var connection = await OpenAsync(ct);
        await using var command = Command(connection, sql, args);
        return await command.ExecuteNonQueryAsync(ct);
    }

    /// <summary>Cada linha vira um objeto JSON com os nomes das colunas.</summary>
    public async Task<List<JsonObject>> QueryAsync(string sql, CancellationToken ct, params (string, object?)[] args)
    {
        await using var connection = await OpenAsync(ct);
        return await QueryAsync(connection, sql, ct, args);
    }

    public static async Task<List<JsonObject>> QueryAsync(
        NpgsqlConnection connection, string sql, CancellationToken ct, params (string, object?)[] args)
    {
        await using var command = Command(connection, sql, args);
        await using var reader = await command.ExecuteReaderAsync(ct);
        var rows = new List<JsonObject>();
        while (await reader.ReadAsync(ct))
        {
            var row = new JsonObject();
            for (var i = 0; i < reader.FieldCount; i++)
            {
                if (reader.IsDBNull(i)) row[reader.GetName(i)] = null;
                else if (reader.GetDataTypeName(i) == "jsonb") row[reader.GetName(i)] = JsonNode.Parse(reader.GetString(i));
                else row[reader.GetName(i)] = JsonSerializer.SerializeToNode(reader.GetValue(i));
            }
            rows.Add(row);
        }
        return rows;
    }

    public ValueTask DisposeAsync() => _source.DisposeAsync();
}
