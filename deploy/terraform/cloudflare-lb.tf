terraform {
  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 4.0"
    }
  }
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token
}

variable "cloudflare_api_token" {
  type        = string
  description = "Cloudflare API Token"
}

variable "zone_id" {
  type        = string
  description = "Cloudflare Zone ID"
}

# Regional Origin Pools
resource "cloudflare_load_balancer_pool" "us_east_pool" {
  name = "us-east-pool"
  origins {
    name    = "us-east-1-gw"
    address = "us-east-1.api.platform.local"
    enabled = true
  }
}

resource "cloudflare_load_balancer_pool" "eu_west_pool" {
  name = "eu-west-pool"
  origins {
    name    = "eu-west-1-gw"
    address = "eu-west-1.api.platform.local"
    enabled = true
  }
}

resource "cloudflare_load_balancer_pool" "ap_southeast_pool" {
  name = "ap-southeast-pool"
  origins {
    name    = "ap-southeast-1-gw"
    address = "ap-southeast-1.api.platform.local"
    enabled = true
  }
}

# Global Load Balancer with Geo-Routing
resource "cloudflare_load_balancer" "global_api_lb" {
  zone_id          = var.zone_id
  name             = "api.platform.local"
  fallback_pool_id = cloudflare_load_balancer_pool.us_east_pool.id
  default_pool_ids = [
    cloudflare_load_balancer_pool.us_east_pool.id,
    cloudflare_load_balancer_pool.eu_west_pool.id,
    cloudflare_load_balancer_pool.ap_southeast_pool.id
  ]
  description      = "Global API Gateway Load Balancer"
  proxied          = true
  steering_policy  = "geo"

  # Map traffic regions to the nearest pool
  region_pools {
    region   = "WNAM" # Western North America -> US East (fallback logic)
    pool_ids = [cloudflare_load_balancer_pool.us_east_pool.id]
  }
  region_pools {
    region   = "ENAM" # Eastern North America -> US East
    pool_ids = [cloudflare_load_balancer_pool.us_east_pool.id]
  }
  region_pools {
    region   = "WEU" # Western Europe -> EU West
    pool_ids = [cloudflare_load_balancer_pool.eu_west_pool.id]
  }
  region_pools {
    region   = "SEAS" # Southeast Asia -> AP Southeast
    pool_ids = [cloudflare_load_balancer_pool.ap_southeast_pool.id]
  }
}
