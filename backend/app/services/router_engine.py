import math
import logging
from typing import List, Tuple, Dict, Any
from ..models import Bin, Worker
from ..schemas import Waypoint, OptimizeRouteResponse

logger = logging.getLogger(__name__)

# Campus dumpsite — Elizabeth Sey Hall, University of Ghana, Legon
DEPOT_LAT = 5.6369
DEPOT_LNG = -0.1881
DEPOT_NAME = "Campus Dumpsite (Elizabeth Sey Hall)"

def haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """
    Calculates Haversine distance between two coordinates in meters.
    """
    R = 6371000.0  # Earth's radius in meters
    phi_1 = math.radians(lat1)
    phi_2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)

    a = (math.sin(delta_phi / 2.0) ** 2 +
         math.cos(phi_1) * math.cos(phi_2) * (math.sin(delta_lambda / 2.0) ** 2))
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return R * c

def solve_vrp_ortools(
    worker: Worker, 
    bins: List[Bin], 
    start_lat: float, 
    start_lng: float
) -> Tuple[List[Waypoint], float]:
    """
    Attempts to solve the TSP routing path using Google OR-Tools.
    Falls back to heuristics if OR-Tools is not installed or raises an exception.
    """
    try:
        from ortools.constraint_solver import routing_enums_pb2
        from ortools.constraint_solver import pywrapcp
    except ImportError:
        logger.warning("Google OR-Tools not available. Falling back to Heuristic Solver.")
        return solve_vrp_heuristic(worker, bins, start_lat, start_lng)

    if not bins:
        # Just return path from start to depot
        dist = haversine_distance(start_lat, start_lng, DEPOT_LAT, DEPOT_LNG)
        waypoints = [
            Waypoint(location_name="Start Location", latitude=start_lat, longitude=start_lng, type="worker_start"),
            Waypoint(location_name=DEPOT_NAME, latitude=DEPOT_LAT, longitude=DEPOT_LNG, type="depot")
        ]
        return waypoints, dist

    # Create location list: Index 0 is Start, Index 1..N is Bins, Index N+1 is Depot
    locations = [(start_lat, start_lng, "Start Location", "worker_start", None, None)]
    for b in bins:
        locations.append((b.latitude, b.longitude, b.location_name, "bin", b.organic_fill_rate, b.inorganic_fill_rate, b.id))
    locations.append((DEPOT_LAT, DEPOT_LNG, DEPOT_NAME, "depot", None, None))

    num_locations = len(locations)
    
    # Distance matrix (in integer meters for OR-Tools)
    distance_matrix = []
    for i in range(num_locations):
        row = []
        for j in range(num_locations):
            dist = haversine_distance(locations[i][0], locations[i][1], locations[j][0], locations[j][1])
            row.append(int(dist))
        distance_matrix.append(row)

    # Setting up OR-Tools Routing Model
    # 1 Vehicle, Start Node = 0, End Node = num_locations - 1
    manager = pywrapcp.RoutingIndexManager(num_locations, 1, [0], [num_locations - 1])
    routing = pywrapcp.RoutingModel(manager)

    def distance_callback(from_index, to_index):
        from_node = manager.IndexToNode(from_index)
        to_node = manager.IndexToNode(to_index)
        return distance_matrix[from_node][to_node]

    transit_callback_index = routing.RegisterTransitCallback(distance_callback)
    routing.SetArcCostEvaluatorOfAllVehicles(transit_callback_index)

    search_parameters = pywrapcp.DefaultRoutingSearchParameters()
    search_parameters.first_solution_strategy = (
        routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    )

    solution = routing.SolveWithParameters(search_parameters)

    if solution:
        waypoints = []
        index = routing.Start(0)
        total_distance = 0.0
        
        while not routing.IsEnd(index):
            node = manager.IndexToNode(index)
            loc = locations[node]
            
            # Extract waypoints
            waypoints.append(Waypoint(
                bin_id=loc[6] if len(loc) > 6 else None,
                location_name=loc[2],
                latitude=loc[0],
                longitude=loc[1],
                organic_fill=loc[4],
                inorganic_fill=loc[5],
                type=loc[3]
            ))
            
            previous_index = index
            index = solution.Value(routing.NextVar(index))
            total_distance += routing.GetArcCostForVehicle(previous_index, index, 0)
            
        # Add final depot node
        loc = locations[manager.IndexToNode(index)]
        waypoints.append(Waypoint(
            bin_id=loc[6] if len(loc) > 6 else None,
            location_name=loc[2],
            latitude=loc[0],
            longitude=loc[1],
            organic_fill=loc[4],
            inorganic_fill=loc[5],
            type=loc[3]
        ))
        return waypoints, total_distance
    else:
        logger.warning("OR-Tools failed to find a solution. Falling back to Heuristic solver.")
        return solve_vrp_heuristic(worker, bins, start_lat, start_lng)

def solve_vrp_heuristic(
    worker: Worker, 
    bins: List[Bin], 
    start_lat: float, 
    start_lng: float
) -> Tuple[List[Waypoint], float]:
    """
    Nearest-Neighbor TSP construction heuristic. Always yields a valid path.
    """
    waypoints = []
    total_distance = 0.0
    
    # Start waypoint
    waypoints.append(Waypoint(
        location_name="Start Location",
        latitude=start_lat,
        longitude=start_lng,
        type="worker_start"
    ))
    
    unvisited = list(bins)
    curr_lat, curr_lng = start_lat, start_lng
    
    while unvisited:
        # Find nearest unvisited bin
        nearest_idx = 0
        min_dist = float('inf')
        for idx, b in enumerate(unvisited):
            dist = haversine_distance(curr_lat, curr_lng, b.latitude, b.longitude)
            if dist < min_dist:
                min_dist = dist
                nearest_idx = idx
                
        nearest_bin = unvisited.pop(nearest_idx)
        total_distance += min_dist
        
        waypoints.append(Waypoint(
            bin_id=nearest_bin.id,
            location_name=nearest_bin.location_name,
            latitude=nearest_bin.latitude,
            longitude=nearest_bin.longitude,
            organic_fill=nearest_bin.organic_fill_rate,
            inorganic_fill=nearest_bin.inorganic_fill_rate,
            type="bin"
        ))
        curr_lat, curr_lng = nearest_bin.latitude, nearest_bin.longitude
        
    # Append Depot as final stop
    dist_to_depot = haversine_distance(curr_lat, curr_lng, DEPOT_LAT, DEPOT_LNG)
    total_distance += dist_to_depot
    waypoints.append(Waypoint(
        location_name=DEPOT_NAME,
        latitude=DEPOT_LAT,
        longitude=DEPOT_LNG,
        type="depot"
    ))
    
    return waypoints, total_distance
