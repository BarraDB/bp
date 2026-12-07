using BPCalculator;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using Reqnroll;

namespace BPCalculator.Bdd.Tests.Steps
{
    [Binding]
    public class BloodPressureCategorySteps
    {
        private BloodPressure bp;
        private BPCategory category;
        private double meanArterialPressure;

        [Given("a calculator")]
        public void GivenACalculator()
        {
            bp = new BloodPressure();
        }

        [When(@"I classify a reading of (\d+) over (\d+)")]
        public void WhenIClassifyAReadingOf(int systolic, int diastolic)
        {
            bp.Systolic = systolic;
            bp.Diastolic = diastolic;
            category = bp.Category;
        }

        [Then(@"the category is ""(.*)""")]
        public void ThenTheCategoryIs(string expectedCategory)
        {
            Assert.AreEqual(CategoryNames.Parse(expectedCategory), category);
        }

        [When(@"I calculate the mean arterial pressure from (\d+) over (\d+)")]
        public void WhenICalculateTheMeanArterialPressure(int systolic, int diastolic)
        {
            bp.Systolic = systolic;
            bp.Diastolic = diastolic;
            meanArterialPressure = bp.MeanArterialPressure;
        }

        [Then(@"the mean arterial pressure is (.*)")]
        public void ThenTheMeanArterialPressureIs(double expected)
        {
            // Both sides are rounded to one decimal place, so an exact
            // comparison is safe here.
            Assert.AreEqual(expected, meanArterialPressure);
        }
    }

    // Maps the names used in the feature file to the BPCategory enum.
    internal static class CategoryNames
    {
        internal static BPCategory Parse(string name)
        {
            switch (name)
            {
                case "Low":
                    return BPCategory.Low;
                case "Ideal":
                    return BPCategory.Ideal;
                case "Pre-High":
                    return BPCategory.PreHigh;
                case "High":
                    return BPCategory.High;
                default:
                    Assert.Fail("Unknown category name in feature file: " + name);
                    return BPCategory.Ideal;
            }
        }
    }
}
