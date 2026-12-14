using System.Security.Cryptography;
using System.Text;

namespace GrayFactory.Mcp.Server;

/// <summary>Pure conversion of a text value into a status and a hash.</summary>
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
}
