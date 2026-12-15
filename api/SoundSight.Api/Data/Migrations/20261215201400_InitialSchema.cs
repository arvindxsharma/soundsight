using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace SoundSight.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261215201400_InitialSchema : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "AspNetRoles",
            columns: table => new
            {
                Id = table.Column<string>(type: "text", nullable: false),
                Name = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                NormalizedName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                ConcurrencyStamp = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetRoles", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUsers",
            columns: table => new
            {
                Id = table.Column<string>(type: "text", nullable: false),
                DisplayName = table.Column<string>(type: "text", nullable: true),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                UserName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                NormalizedUserName = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                Email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                NormalizedEmail = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                EmailConfirmed = table.Column<bool>(type: "boolean", nullable: false),
                PasswordHash = table.Column<string>(type: "text", nullable: true),
                SecurityStamp = table.Column<string>(type: "text", nullable: true),
                ConcurrencyStamp = table.Column<string>(type: "text", nullable: true),
                PhoneNumber = table.Column<string>(type: "text", nullable: true),
                PhoneNumberConfirmed = table.Column<bool>(type: "boolean", nullable: false),
                TwoFactorEnabled = table.Column<bool>(type: "boolean", nullable: false),
                LockoutEnd = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                LockoutEnabled = table.Column<bool>(type: "boolean", nullable: false),
                AccessFailedCount = table.Column<int>(type: "integer", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUsers", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "AspNetRoleClaims",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                RoleId = table.Column<string>(type: "text", nullable: false),
                ClaimType = table.Column<string>(type: "text", nullable: true),
                ClaimValue = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetRoleClaims", x => x.Id);
                table.ForeignKey(
                    name: "FK_AspNetRoleClaims_AspNetRoles_RoleId",
                    column: x => x.RoleId,
                    principalTable: "AspNetRoles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUserClaims",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                UserId = table.Column<string>(type: "text", nullable: false),
                ClaimType = table.Column<string>(type: "text", nullable: true),
                ClaimValue = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUserClaims", x => x.Id);
                table.ForeignKey(
                    name: "FK_AspNetUserClaims_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUserLogins",
            columns: table => new
            {
                LoginProvider = table.Column<string>(type: "text", nullable: false),
                ProviderKey = table.Column<string>(type: "text", nullable: false),
                ProviderDisplayName = table.Column<string>(type: "text", nullable: true),
                UserId = table.Column<string>(type: "text", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUserLogins", x => new { x.LoginProvider, x.ProviderKey });
                table.ForeignKey(
                    name: "FK_AspNetUserLogins_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUserRoles",
            columns: table => new
            {
                UserId = table.Column<string>(type: "text", nullable: false),
                RoleId = table.Column<string>(type: "text", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUserRoles", x => new { x.UserId, x.RoleId });
                table.ForeignKey(
                    name: "FK_AspNetUserRoles_AspNetRoles_RoleId",
                    column: x => x.RoleId,
                    principalTable: "AspNetRoles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_AspNetUserRoles_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "AspNetUserTokens",
            columns: table => new
            {
                UserId = table.Column<string>(type: "text", nullable: false),
                LoginProvider = table.Column<string>(type: "text", nullable: false),
                Name = table.Column<string>(type: "text", nullable: false),
                Value = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AspNetUserTokens", x => new { x.UserId, x.LoginProvider, x.Name });
                table.ForeignKey(
                    name: "FK_AspNetUserTokens_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "profiles",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                UserId = table.Column<string>(type: "text", nullable: false),
                Name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                IsActive = table.Column<bool>(type: "boolean", nullable: false),
                QuietStart = table.Column<TimeOnly>(type: "time without time zone", nullable: true),
                QuietEnd = table.Column<TimeOnly>(type: "time without time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_profiles", x => x.Id);
                table.ForeignKey(
                    name: "FK_profiles_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "sound_classes",
            columns: table => new
            {
                Id = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                OwnerUserId = table.Column<string>(type: "text", nullable: true),
                Name = table.Column<string>(type: "character varying(60)", maxLength: 60, nullable: false),
                Icon = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                ModelLabels = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_sound_classes", x => x.Id);
                table.ForeignKey(
                    name: "FK_sound_classes_AspNetUsers_OwnerUserId",
                    column: x => x.OwnerUserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "viewer_links",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                OwnerUserId = table.Column<string>(type: "text", nullable: false),
                ViewerUserId = table.Column<string>(type: "text", nullable: true),
                InviteCode = table.Column<string>(type: "text", nullable: true),
                Status = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                RevokedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_viewer_links", x => x.Id);
                table.ForeignKey(
                    name: "FK_viewer_links_AspNetUsers_OwnerUserId",
                    column: x => x.OwnerUserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_viewer_links_AspNetUsers_ViewerUserId",
                    column: x => x.ViewerUserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "alert_rules",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                ProfileId = table.Column<Guid>(type: "uuid", nullable: false),
                SoundClassId = table.Column<string>(type: "character varying(64)", nullable: false),
                Enabled = table.Column<bool>(type: "boolean", nullable: false),
                Priority = table.Column<string>(type: "character varying(10)", maxLength: 10, nullable: false),
                Threshold = table.Column<double>(type: "double precision", nullable: false),
                DurationS = table.Column<int>(type: "integer", nullable: false),
                CooldownS = table.Column<int>(type: "integer", nullable: false),
                Colour = table.Column<string>(type: "character varying(9)", maxLength: 9, nullable: false),
                VibrationPattern = table.Column<string>(type: "text", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_alert_rules", x => x.Id);
                table.CheckConstraint("ck_alert_rules_priority", "\"Priority\" IN ('low','normal','critical')");
                table.CheckConstraint("ck_alert_rules_threshold", "\"Threshold\" >= 0 AND \"Threshold\" <= 1");
                table.ForeignKey(
                    name: "FK_alert_rules_profiles_ProfileId",
                    column: x => x.ProfileId,
                    principalTable: "profiles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_alert_rules_sound_classes_SoundClassId",
                    column: x => x.SoundClassId,
                    principalTable: "sound_classes",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "custom_sound_prototypes",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                SoundClassId = table.Column<string>(type: "character varying(64)", nullable: false),
                Embedding = table.Column<float[]>(type: "real[]", nullable: false),
                SampleCount = table.Column<int>(type: "integer", nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_custom_sound_prototypes", x => x.Id);
                table.ForeignKey(
                    name: "FK_custom_sound_prototypes_sound_classes_SoundClassId",
                    column: x => x.SoundClassId,
                    principalTable: "sound_classes",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "events",
            columns: table => new
            {
                Id = table.Column<Guid>(type: "uuid", nullable: false),
                UserId = table.Column<string>(type: "text", nullable: false),
                ProfileId = table.Column<Guid>(type: "uuid", nullable: true),
                SoundClassId = table.Column<string>(type: "character varying(64)", nullable: false),
                Confidence = table.Column<double>(type: "double precision", nullable: false),
                DetectedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                AcknowledgedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                LatencyMs = table.Column<int>(type: "integer", nullable: false),
                MarkedFalseAlarm = table.Column<bool>(type: "boolean", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_events", x => x.Id);
                table.ForeignKey(
                    name: "FK_events_AspNetUsers_UserId",
                    column: x => x.UserId,
                    principalTable: "AspNetUsers",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
                table.ForeignKey(
                    name: "FK_events_profiles_ProfileId",
                    column: x => x.ProfileId,
                    principalTable: "profiles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.SetNull);
                table.ForeignKey(
                    name: "FK_events_sound_classes_SoundClassId",
                    column: x => x.SoundClassId,
                    principalTable: "sound_classes",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.InsertData(
            table: "sound_classes",
            columns: new[] { "Id", "Icon", "ModelLabels", "Name", "OwnerUserId" },
            values: new object[,]
            {
                { "baby", "👶", "Baby cry, infant cry|Crying, sobbing", "Baby crying", null },
                { "dog", "🐕", "Bark|Dog|Bow-wow|Yip|Howl", "Dog barking", null },
                { "doorbell", "🔔", "Doorbell|Ding-dong|Chime|Ding|Bell", "Doorbell", null },
                { "knock", "✊", "Knock|Door|Tap", "Knock on the door", null },
                { "phone", "📞", "Telephone bell ringing|Ringtone|Telephone", "Phone ringing", null },
                { "smoke_alarm", "🔥", "Smoke detector, smoke alarm|Fire alarm|Alarm|Buzzer|Siren|Civil defense siren", "Smoke or fire alarm", null },
                { "timer", "⏲️", "Beep, bleep|Alarm clock|Microwave oven", "Timer or appliance beep", null },
                { "whistle", "📣", "Whistle|Whistling|Air horn, truck horn", "Whistle", null }
            });

        migrationBuilder.CreateIndex(
            name: "IX_alert_rules_ProfileId_SoundClassId",
            table: "alert_rules",
            columns: new[] { "ProfileId", "SoundClassId" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_alert_rules_SoundClassId",
            table: "alert_rules",
            column: "SoundClassId");

        migrationBuilder.CreateIndex(
            name: "IX_AspNetRoleClaims_RoleId",
            table: "AspNetRoleClaims",
            column: "RoleId");

        migrationBuilder.CreateIndex(
            name: "RoleNameIndex",
            table: "AspNetRoles",
            column: "NormalizedName",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_AspNetUserClaims_UserId",
            table: "AspNetUserClaims",
            column: "UserId");

        migrationBuilder.CreateIndex(
            name: "IX_AspNetUserLogins_UserId",
            table: "AspNetUserLogins",
            column: "UserId");

        migrationBuilder.CreateIndex(
            name: "IX_AspNetUserRoles_RoleId",
            table: "AspNetUserRoles",
            column: "RoleId");

        migrationBuilder.CreateIndex(
            name: "EmailIndex",
            table: "AspNetUsers",
            column: "NormalizedEmail");

        migrationBuilder.CreateIndex(
            name: "UserNameIndex",
            table: "AspNetUsers",
            column: "NormalizedUserName",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_custom_sound_prototypes_SoundClassId",
            table: "custom_sound_prototypes",
            column: "SoundClassId",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_events_ProfileId",
            table: "events",
            column: "ProfileId");

        migrationBuilder.CreateIndex(
            name: "IX_events_SoundClassId",
            table: "events",
            column: "SoundClassId");

        migrationBuilder.CreateIndex(
            name: "IX_events_UserId_DetectedAt",
            table: "events",
            columns: new[] { "UserId", "DetectedAt" });

        migrationBuilder.CreateIndex(
            name: "IX_profiles_UserId",
            table: "profiles",
            column: "UserId");

        migrationBuilder.CreateIndex(
            name: "IX_sound_classes_OwnerUserId",
            table: "sound_classes",
            column: "OwnerUserId");

        migrationBuilder.CreateIndex(
            name: "IX_viewer_links_InviteCode",
            table: "viewer_links",
            column: "InviteCode",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_viewer_links_OwnerUserId",
            table: "viewer_links",
            column: "OwnerUserId");

        migrationBuilder.CreateIndex(
            name: "IX_viewer_links_ViewerUserId",
            table: "viewer_links",
            column: "ViewerUserId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "alert_rules");

        migrationBuilder.DropTable(
            name: "AspNetRoleClaims");

        migrationBuilder.DropTable(
            name: "AspNetUserClaims");

        migrationBuilder.DropTable(
            name: "AspNetUserLogins");

        migrationBuilder.DropTable(
            name: "AspNetUserRoles");

        migrationBuilder.DropTable(
            name: "AspNetUserTokens");

        migrationBuilder.DropTable(
            name: "custom_sound_prototypes");

        migrationBuilder.DropTable(
            name: "events");

        migrationBuilder.DropTable(
            name: "viewer_links");

        migrationBuilder.DropTable(
            name: "AspNetRoles");

        migrationBuilder.DropTable(
            name: "profiles");

        migrationBuilder.DropTable(
            name: "sound_classes");

        migrationBuilder.DropTable(
            name: "AspNetUsers");
    }
}
