using System.Security.Cryptography;
using System.Text;

namespace GrayFactory.Mcp.Server;

/// <summary>Pure conversion of a text value into a status and a hash.</summary>
public static class SessionHashReader
{
    /// <summary>Classifies a text value: <c>null</c> is missing, empty is invalid, anything else is present.</summary>
    public static SessionHash Classify(string? text)
    {
        if (text is null)
        {
            return new SessionHash(SessionHashStatus.Missing, null);
        }

        if (text.Length == 0)
        {
            return new SessionHash(SessionHashStatus.Invalid, null);
        }

        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(text));
        return new SessionHash(SessionHashStatus.Present, Convert.ToHexStringLower(hash));
    }
}
