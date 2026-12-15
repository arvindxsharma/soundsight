# Build and run the ASP.NET Core API. Used for AWS App Runner / Elastic Beanstalk.
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src
COPY api/ ./api/
RUN dotnet publish api/SoundSight.Api -c Release -o /out

FROM mcr.microsoft.com/dotnet/aspnet:11.0
WORKDIR /app
COPY --from=build /out .
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "SoundSight.Api.dll"]
