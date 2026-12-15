using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace SoundSight.Api.Hubs;

/// <summary>
/// Real-time channel for caregivers. The server only pushes; clients never send audio or commands.
/// Messages are addressed per user id at send time, so a revoked link stops alerts immediately.
/// </summary>
[Authorize]
public class AlertsHub : Hub;
