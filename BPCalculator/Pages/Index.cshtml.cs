using System.Diagnostics;
﻿using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;
using Microsoft.Extensions.Logging;

// page model

namespace BPCalculator.Pages
{
    public class BloodPressureModel : PageModel
    {
        // AddSource("BPCalculator") Add logger
        private static readonly ActivitySource Calculator = new("BPCalculator");

        private readonly ILogger<BloodPressureModel> _logger;

        public BloodPressureModel(ILogger<BloodPressureModel> logger)
        {
            _logger = logger;
        }

        [BindProperty]                              // bound on POST
        public BloodPressure BP { get; set; }

        // setup initial data
        public void OnGet()
        {
            BP = new BloodPressure() { Systolic = 100, Diastolic = 60 };
        }

        // POST, validate
        public IActionResult OnPost()
        {
            // extra validation
            if (!(BP.Systolic > BP.Diastolic))
            {
                ModelState.AddModelError("", "Systolic must be greater than Diastolic");
                _logger.LogWarning("Rejected input {Systolic}/{Diastolic}: systolic must be greater than diastolic",
                    BP.Systolic, BP.Diastolic);
                return Page();
            }

            if (ModelState.IsValid)
            {
                // Accept custom events for telemetry
                using var calculation = Calculator.StartActivity("BP.Calculation");
                calculation?.SetTag("bp.category", BP.Category.ToString());
                calculation?.SetTag("bp.systolic", BP.Systolic);
                calculation?.SetTag("bp.diastolic", BP.Diastolic);
                calculation?.SetTag("bp.map", BP.MeanArterialPressure);

                _logger.LogInformation("Calculation {Category}: {Systolic}/{Diastolic}, MAP {Map} mmHg",
                    BP.Category, BP.Systolic, BP.Diastolic, BP.MeanArterialPressure);
            }

            return Page();
        }
    }
}