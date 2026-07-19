id      = "docker-pulsar"
name    = "Local Docker Pulsar"
runtime = "local"

input "containerName" {
  required = true
  ask      = true
  default  = "pulsar"
}

step "docker_ports" {
  scopes  = ["endpoints"]
  command = <<-EOT
    docker inspect --format '{"brokerPort":"{{(index (index .NetworkSettings.Ports "6650/tcp") 0).HostPort}}","adminPort":"{{(index (index .NetworkSettings.Ports "8080/tcp") 0).HostPort}}"}' '${input.containerName}'
  EOT

  parse "json" {
    fields = {
      brokerPort = "$.brokerPort"
      adminPort  = "$.adminPort"
    }
  }
}

step "admin_token" {
  scopes  = ["credentials"]
  command = "docker exec '${input.containerName}' cat /pulsar/tokens/admin-token"

  parse "text" {
    field     = "adminToken"
    sensitive = true
  }
}

outputs {
  profile {
    name  = connector.name
    token = state.adminToken

    pulsar {
      service_url = "pulsar://localhost:${state.brokerPort}"
      admin_url   = "http://localhost:${state.adminPort}"
    }

    auth {
      mode = "TOKEN"
    }

    credential "admin" {
      token           = state.adminToken
      admin_auth_mode = "SAME"

      auth {
        mode = "TOKEN"
      }
    }
  }

  schema_mappings {
    from           = ""
    filename_regex = ""
    topic_pattern  = ""
  }
}
