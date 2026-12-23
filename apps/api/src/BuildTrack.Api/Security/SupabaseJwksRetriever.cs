using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace BuildTrack.Api.Security;

public sealed class SupabaseJwksRetriever(string issuer) : IConfigurationRetriever<OpenIdConnectConfiguration>
{
    public async Task<OpenIdConnectConfiguration> GetConfigurationAsync(string address,
        IDocumentRetriever retriever, CancellationToken cancellationToken)
    {
        var document = await retriever.GetDocumentAsync(address, cancellationToken);
        var keys = new JsonWebKeySet(document);
        var configuration = new OpenIdConnectConfiguration { Issuer = issuer };
        foreach (var key in keys.GetSigningKeys()) configuration.SigningKeys.Add(key);
        if (configuration.SigningKeys.Count == 0) throw new InvalidDataException("Supabase JWKS has no signing keys.");
        return configuration;
    }
}
