Feature: Blood pressure category
	As a user of the Blood Pressure Category Calculator
	I want a category for a systolic and diastolic reading
	So that I can understand whether my reading is low, ideal, pre-high or high


Background:
	Given a calculator

Rule: A reading in the low band is reported as low blood pressure

	Scenario Outline: Both values are inside the low band
		When I classify a reading of <systolic> over <diastolic>
		Then the category is "<category>"

		Examples:
			| systolic | diastolic | category |
			| 85       | 55        | Low      |
			| 89       | 59        | Low      |

	Scenario Outline: Only one value is in the low band
		# Documented interpretation: one low value is enough to report Low.
		When I classify a reading of <systolic> over <diastolic>
		Then the category is "<category>"

		Examples:
			| systolic | diastolic | category |
			| 85       | 70        | Low      |
			| 100      | 55        | Low      |
			| 145      | 59        | Low      |

	Scenario Outline: Values at the lower edges of the low band are not low
		When I classify a reading of <systolic> over <diastolic>
		Then the category is "<category>"

		Examples:
			| systolic | diastolic | category |
			| 90       | 60        | Ideal    |
			| 91       | 61        | Ideal    |

Rule: A normal reading is reported as ideal blood pressure

	Scenario Outline: Values inside the ideal band
		When I classify a reading of <systolic> over <diastolic>
		Then the category is "<category>"

		Examples:
			| systolic | diastolic | category |
			| 100      | 70        | Ideal    |
			| 110      | 75        | Ideal    |
			| 119      | 79        | Ideal    |

	Scenario Outline: Values at 120 over 80 stay ideal
		# Documented interpretation: the ideal band is exclusive of 120 and 80.
		When I classify a reading of <systolic> over <diastolic>
		Then the category is "<category>"

		Examples:
			| systolic | diastolic | category |
			| 120      | 80        | Ideal    |
			| 120      | 70        | Ideal    |
			| 110      | 80        | Ideal    |

Rule: One value above the ideal band raises the reading to pre-high

	Scenario Outline: The higher of the two bands decides the category
		When I classify a reading of <systolic> over <diastolic>
		Then the category is "<category>"

		Examples:
			| systolic | diastolic | category |
			| 121      | 75        | Pre-High |
			| 115      | 81        | Pre-High |
			| 121      | 81        | Pre-High |
			| 139      | 89        | Pre-High |

Rule: Any value in the high band is reported as high blood pressure

	Scenario Outline: Values at or above the high band limits
		When I classify a reading of <systolic> over <diastolic>
		Then the category is "<category>"

		Examples:
			| systolic | diastolic | category |
			| 140      | 75        | High     |
			| 115      | 90        | High     |
			| 140      | 90        | High     |
			| 180      | 110       | High     |

Rule: The calculator also reports mean arterial pressure

	Scenario Outline: Mean arterial pressure uses the diastolic value twice
		When I calculate the mean arterial pressure from <systolic> over <diastolic>
		Then the mean arterial pressure is <map>

		Examples:
			| systolic | diastolic | map   |
			| 120      | 80        | 93.3  |
			| 100      | 60        | 73.3  |
			| 140      | 90        | 106.7 |
			| 190      | 100       | 130   |
