using System.Security.Cryptography;
using System.Text;
using System.Text.Json.Nodes;

namespace GrayFactory.Mcp.Probe;

/// <summary>Pure conversion of a text value or a <c>_meta</c> entry into a status and a hash.</summary>
public static class MetaFieldReader
{
    /// <summary>Classifies a text value: <c>null</c> is missing, empty is invalid, anything else is present.</summary>
    public static MetaField Classify(string? text)
    {
        if (text is null)
        {
            return new MetaField(MetaFieldStatus.Missing, null);
        }

        if (text.Length == 0)
        {
            return new MetaField(MetaFieldStatus.Invalid, null);
        }

        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(text));
        return new MetaField(MetaFieldStatus.Present, Convert.ToHexStringLower(hash));
    }

    public static MetaField Read(JsonObject? meta, string key)
    {
        if (meta is null || !meta.TryGetPropertyValue(key, out JsonNode? node))
        {
            return new MetaField(MetaFieldStatus.Missing, null);
        }

        if (node is JsonValue value && value.TryGetValue(out string? text))
        {
            return Classify(text);
        }

        return new MetaField(MetaFieldStatus.Invalid, null);
    }
}
