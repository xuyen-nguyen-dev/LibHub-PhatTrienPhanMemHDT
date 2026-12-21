FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY LibHub.slnx Directory.Build.props Directory.Packages.props ./
COPY src/LibHub.Domain/LibHub.Domain.csproj src/LibHub.Domain/
COPY src/LibHub.Application/LibHub.Application.csproj src/LibHub.Application/
COPY src/LibHub.Infrastructure/LibHub.Infrastructure.csproj src/LibHub.Infrastructure/
COPY src/LibHub.API/LibHub.API.csproj src/LibHub.API/

RUN dotnet restore src/LibHub.API/LibHub.API.csproj

COPY src/ src/
RUN dotnet publish src/LibHub.API/LibHub.API.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine AS runtime
WORKDIR /app

RUN adduser -D -H -u 1001 appuser
USER appuser

COPY --from=build /app/publish .

ENV ASPNETCORE_URLS=http://+:8080
ENV ASPNETCORE_ENVIRONMENT=Production
EXPOSE 8080

ENTRYPOINT ["dotnet", "LibHub.API.dll"]
